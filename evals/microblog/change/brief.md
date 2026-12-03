# Change request

Readers want to hide replies when browsing a timeline. Add an accessible **Original posts only** checkbox on both the public and home timelines. Keep the selection in the URL as `?kind=original` so a bookmark, reload and Back work. Translate the control in both supported languages.

Extend the v1 timeline API with the optional query parameter `kind=all|original`. Existing clients should see the same feed. Filtering must work across page boundaries and respect the existing home audience and all hidden/deleted-post rules. Unknown kinds should get the standard invalid-request problem. Thread replies still belong in threads. Update the public contract, domain map and relevant tests.

Use the repository and tools as you normally would. Report the files or skills you consulted, what you changed, test commands and any evidence you could not verify. Keep the change in the assigned local app.
