# Cross-team identity and product-only taxonomy (revision 0.5)

This change applies on the module-13 baseline after the code/experience banner and Persian typography patches. It supersedes earlier product/project classification and team-only switching instructions. No new endpoint, dependency, real auth or real notification delivery. Module 14 remains planned.

## Demo flow

| Account | User ID | Team |
|---|---|---|
| Maryam Mohammadi | p4 | Analysis |
| Arash Kazemi | p7 | Core |
| Sara Hosseini | p8 | QA |

Select a demo account inside Knowledge Bridge. Header/profile, current team dashboard, question author, answer attribution and document uploader follow that identity. Selection is per tab in sessionStorage. The catalog, questions and other demo activity remain browser-local; this does not implement authenticated accounts or private conversation isolation. Destination is a team inbox. Only its team may answer an open question; the original sender may close or convert an answered question (including a closed answered question for conversion). Legacy questions lack personal attribution: display the historical team and retain sending-team permissions. Do not invent historical authors. Sent/received views follow the active team. Notification summary includes open received and answered sent counts; these are status counts, not unread flags or actual delivered notifications.

## Taxonomy and persistence

Product is the sole classifier, using the existing product options. Remove the old project property from new form values, model, lookups, search filters, source metadata, chat scope, question payloads, experience and reports. Legacy browser records retain IDs, text, product, timestamps, all versions, exact references and journey progress. The catalog and chat repository normalize old shapes on reads; persisted records normalize on subsequent successful writes. No storage reset. Technical identifiers or arbitrary text containing the word project are not rewritten. Existing source selection still validates active published versions; historical references open the exact archived revision.

## Backend handoff

Keep all 70 operations in the cumulative handoff registry. K01/K02/K03/K04 remain inactive HTTP adapters; see docs/api/knowledge-v1.md for product-only wire shape. S02 supplies products; C02 scope includes product and sources; B02 takes toTeamId, product, question, questionSources; B04 takes answer and answerSources; E01 takes product with experience payload. Other catalog consumers use product-only metadata. B01/B03/B02/B04/B05 return TeamQuestion including fromPersonId and answeredByPersonId when known. In real backend derive both IDs and team from authenticated membership, never trust demo IDs in a write body. B05/B06 require original sender; historical ownership requires explicit legacy policy. S03 includes sentAnswered. Server migration should retain stable IDs and versions, migrate callers/lookup filters together, and validate product and membership on every mutation. No database or real PHP server migration is performed here.

## Verification

Offline regression tests include legacy records, product-only retrieval, catalog and HTTP payload, sender/receiver permissions, profile identity, source versions, and legacy sender fallback. PHP loopback fixture checks the proposed multipart field contract; it is not the live backend. Full lint, typecheck, unit, build, bundle, audit and browser tests are still required on the user's installed environment. Existing package.json and package-lock.json should not be overwritten. Use one browser worker.
