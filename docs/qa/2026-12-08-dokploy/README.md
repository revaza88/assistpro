# Authenticated read-only Dokploy evidence

The user signed in and authorized only inspection. `panel-readonly.json` is a
sanitized transcription of visible deployment records, build logs, container
inspect views, service backup tabs and `/backups` directory entries. Full inspect
JSON, credentials, cookies, account email, deployment webhook and archive contents
are intentionally excluded. No dump was opened/downloaded and no restore/SQL ran.

`public-http.json` independently records GET-only public health/release/chat/contact
and eight asset hash checks after the authenticated inspection. Public HTTP source
identity remains null, separately from the panel's verified deployment/image chain.

UI health/package env/file listing are not SQL row counts or a populated production
restore. Absence of configured off-site backups is scoped to this service's Dokploy
tabs; manual backups elsewhere were not investigated. No new application tests
were required: this change only records inspection, and application code is unchanged.
