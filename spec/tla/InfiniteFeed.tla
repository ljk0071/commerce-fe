---------------------------- MODULE InfiniteFeed ----------------------------
(***************************************************************************)
(* The mobile product feed of docs/architecture.md, section                *)
(* "무한 스크롤 상태 기계".                                                 *)
(*                                                                         *)
(* Reduce is the reducer: a pure function from the feed state and one      *)
(* event to the next feed state. Dispatch runs it and the effect, which    *)
(* sends one listProducts request each time the status enters "loading".   *)
(* Requests wait in a bag, so the server answers them late and in any      *)
(* order. RESET can happen in any state. With MaxInserts > 0 the server    *)
(* inserts new products at the head of the list (sort NEWEST) at any time. *)
(*                                                                         *)
(* The server reads its data when it answers, not when the request leaves. *)
(* Between those two moments the reducer of the same generation can only   *)
(* wait or RESET, and RESET makes the answer stale, so the shortcut hides   *)
(* no behavior the reducer can observe.                                    *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets, Bags

CONSTANTS
    Queries,      \* Query q keeps the product ids that q divides. q = 1 is the unfiltered list.
    NumProducts,  \* Products at the start. Ids 1..NumProducts, the highest id is the newest.
    PageSize,     \* The size query parameter.
    MaxFailures,  \* FAILED responses allowed in one behavior.
    MaxResets,    \* RESET events allowed in one behavior.
    MaxInserts    \* Products the server inserts at the head. 0 means a static catalog.

ASSUME
    /\ Queries \subseteq Nat \ {0}
    /\ PageSize \in Nat \ {0}
    /\ {NumProducts, MaxFailures, MaxResets, MaxInserts} \subseteq Nat

VARIABLES
    catalog,   \* Server: product ids in list order, newest first.
    feed,      \* Client: the reducer state.
    inflight,  \* Network: bag of listProducts requests that wait for an answer.
    snapshot,  \* Ghost: the result of feed.query at the last RESET. Only properties read it.
    failures,  \* Bound for NetworkFails.
    resets,    \* Bound for UserResets.
    inserts    \* Bound for ServerInserts.

vars == <<catalog, feed, inflight, snapshot, failures, resets, inserts>>

Statuses == {"idle", "loading", "error", "exhausted"}
ProductIds == 1..(NumProducts + MaxInserts)
Generations == 0..MaxResets

-----------------------------------------------------------------------------
(* Server: GET /api/v1/products, operationId listProducts.                 *)

Min(a, b) == IF a < b THEN a ELSE b

Result(q) == SelectSeq(catalog, LAMBDA id : id % q = 0)

NumPages(list) == (Len(list) + PageSize - 1) \div PageSize

PageOf(list, p) == SubSeq(list, p * PageSize + 1, Min(Len(list), (p + 1) * PageSize))

\* The parts of a ProductPage that the reducer reads: page.number, content ids, page.totalPages.
Answer(q, p) == [page |-> p, items |-> PageOf(Result(q), p), totalPages |-> NumPages(Result(q))]

\* ?page=N in the URL picks the page the feed starts at.
StartPages(q) == IF NumPages(Result(q)) = 0 THEN {0} ELSE 0..(NumPages(Result(q)) - 1)

-----------------------------------------------------------------------------
(* Client: the reducer and its effect.                                     *)

\* Each list entry keeps the generation of the response that added it.
Tag(ids, g) == [i \in 1..Len(ids) |-> [id |-> ids[i], generation |-> g]]

Ids(list) == {list[i].id : i \in 1..Len(list)}

\* The ids that are not on the list yet, in response order.
Fresh(list, ids) == SelectSeq(ids, LAMBDA id : id \notin Ids(list))

AfterPage(page, totalPages) == IF page + 1 >= totalPages THEN "exhausted" ELSE "idle"

Last(s) == s[Len(s)]

Range(s) == {s[i] : i \in DOMAIN s}

\* The state that RESET { query, firstPage } builds for generation g.
Start(q, first, g) ==
    [status     |-> AfterPage(first.page, first.totalPages),
     generation |-> g,
     query      |-> q,
     pages      |-> <<first.page>>,
     items      |-> Tag(first.items, g),
     totalPages |-> first.totalPages]

Reduce(f, e) ==
    CASE e.type = "LOAD_MORE" ->
            IF f.status = "idle" THEN [f EXCEPT !.status = "loading"] ELSE f
      [] e.type = "LOADED" ->
            IF e.generation = f.generation /\ f.status = "loading"
            THEN [f EXCEPT !.status     = AfterPage(e.page, e.totalPages),
                           !.pages      = Append(f.pages, e.page),
                           !.items      = f.items \o Tag(Fresh(f.items, e.items), e.generation),
                           !.totalPages = e.totalPages]
            ELSE f
      [] e.type = "FAILED" ->
            IF e.generation = f.generation /\ f.status = "loading"
            THEN [f EXCEPT !.status = "error"]
            ELSE f
      [] e.type = "RETRY" ->
            IF f.status = "error" THEN [f EXCEPT !.status = "loading"] ELSE f
      [] e.type = "RESET" ->
            Start(e.query, e.firstPage, f.generation + 1)

\* The request for the page after the last page received.
Request(f) == [generation |-> f.generation, query |-> f.query, page |-> Last(f.pages) + 1]

\* Runs the reducer on event e. net is the bag of requests before the effect runs.
Dispatch(e, net) ==
    LET next == Reduce(feed, e) IN
    /\ feed' = next
    /\ inflight' = IF feed.status # "loading" /\ next.status = "loading"
                   THEN net (+) SetToBag({Request(next)})
                   ELSE net

-----------------------------------------------------------------------------
(* Actions.                                                                *)

\* The sentinel enters the viewport, or the user presses "더 보기".
UserScrolls ==
    /\ Dispatch([type |-> "LOAD_MORE"], inflight)
    /\ UNCHANGED <<catalog, snapshot, failures, resets, inserts>>

UserRetries ==
    /\ Dispatch([type |-> "RETRY"], inflight)
    /\ UNCHANGED <<catalog, snapshot, failures, resets, inserts>>

ServerAnswers(m) ==
    LET a == Answer(m.query, m.page) IN
    /\ Dispatch([type |-> "LOADED", generation |-> m.generation, page |-> a.page,
                 items |-> a.items, totalPages |-> a.totalPages],
                inflight (-) SetToBag({m}))
    /\ UNCHANGED <<catalog, snapshot, failures, resets, inserts>>

NetworkFails(m) ==
    /\ failures < MaxFailures
    /\ failures' = failures + 1
    /\ Dispatch([type |-> "FAILED", generation |-> m.generation], inflight (-) SetToBag({m}))
    /\ UNCHANGED <<catalog, snapshot, resets, inserts>>

\* The user changes the search, category, or sort, or opens the list again.
\* The server renders the first page, and the client dispatches RESET with it.
UserResets(q, p) ==
    /\ resets < MaxResets
    /\ resets' = resets + 1
    /\ snapshot' = Result(q)
    /\ Dispatch([type |-> "RESET", query |-> q, firstPage |-> Answer(q, p)], inflight)
    /\ UNCHANGED <<catalog, failures, inserts>>

ServerInserts ==
    /\ inserts < MaxInserts
    /\ inserts' = inserts + 1
    /\ catalog' = <<NumProducts + inserts + 1>> \o catalog
    /\ UNCHANGED <<feed, inflight, snapshot, failures, resets>>

Init ==
    /\ catalog = [i \in 1..NumProducts |-> NumProducts + 1 - i]
    /\ \E q \in Queries : \E p \in StartPages(q) :
          /\ feed = Start(q, Answer(q, p), 0)
          /\ snapshot = Result(q)
    /\ inflight = EmptyBag
    /\ failures = 0
    /\ resets = 0
    /\ inserts = 0

Next ==
    \/ UserScrolls
    \/ UserRetries
    \/ \E m \in BagToSet(inflight) : ServerAnswers(m) \/ NetworkFails(m)
    \/ \E q \in Queries : \E p \in StartPages(q) : UserResets(q, p)
    \/ ServerInserts

\* The user keeps scrolling and presses retry after an error. The server answers.
Fairness ==
    /\ WF_vars(UserScrolls)
    /\ WF_vars(UserRetries)
    /\ WF_vars(\E m \in BagToSet(inflight) : ServerAnswers(m))

Spec == Init /\ [][Next]_vars /\ Fairness

-----------------------------------------------------------------------------
(* Properties.                                                             *)

Shown == Ids(feed.items)

\* Ids that list ranks at or after the first position of the start page.
FromStart(list) == {list[i] : i \in (feed.pages[1] * PageSize + 1)..Len(list)}

CurrentRequests == {m \in BagToSet(inflight) : m.generation = feed.generation}

TypeOK ==
    /\ catalog \in Seq(ProductIds)
    /\ feed.status \in Statuses
    /\ feed.generation \in Generations
    /\ feed.query \in Queries
    /\ feed.pages \in Seq(Nat) /\ Len(feed.pages) >= 1
    /\ feed.items \in Seq([id : ProductIds, generation : Generations])
    /\ feed.totalPages \in Nat
    /\ IsABag(inflight)
    /\ BagToSet(inflight) \subseteq [generation : Generations, query : Queries, page : Nat]
    /\ snapshot \in Seq(ProductIds)
    /\ failures \in 0..MaxFailures
    /\ resets \in 0..MaxResets
    /\ inserts \in 0..MaxInserts

\* At most one request of the current generation is in flight.
AtMostOneInFlight ==
    \/ CurrentRequests = {}
    \/ \E m \in CurrentRequests : CurrentRequests = {m} /\ CopiesIn(m, inflight) = 1

\* The feed waits for a request exactly when it is loading.
OneRequestWhileLoading == (CurrentRequests # {}) <=> (feed.status = "loading")

NoDuplicateItems ==
    \A i, j \in 1..Len(feed.items) : i < j => feed.items[i].id # feed.items[j].id

ContiguousPages ==
    \A i \in 2..Len(feed.pages) : feed.pages[i] = feed.pages[i - 1] + 1

\* exhausted only after the last page that the result had at RESET.
ExhaustedOnlyAtEnd ==
    feed.status = "exhausted" => Last(feed.pages) + 1 >= NumPages(snapshot)

\* An exhausted feed shows every product that the result had at RESET, from the start page on.
NoItemSkipped ==
    feed.status = "exhausted" => FromStart(snapshot) \subseteq Shown

\* An exhausted feed that started at page 0 shows every product the server lists now.
\* It holds for a static catalog. Head inserts break it: see
\* spec/tla/counterexamples/InfiniteFeed_insert_gap.cfg, which uses StopWhenExhausted
\* as a state constraint so that every insert lands before the last page loads.
ShowsLatestResult ==
    feed.status = "exhausted" /\ feed.pages[1] = 0 => Range(Result(feed.query)) \subseteq Shown

\* Every product on the list came from a response of the current generation.
StaleResponsesIgnored ==
    \A i \in 1..Len(feed.items) : feed.items[i].generation = feed.generation

StopWhenExhausted == feed.status # "exhausted"

\* Each generation reaches exhausted unless a RESET replaces it first.
FeedEventuallyExhausted ==
    \A g \in Generations :
        feed.generation = g ~> (feed.status = "exhausted" \/ feed.generation # g)
=============================================================================
