# Frozen runtime acceptance evidence

Source commit5d6e6dfd72493c4cd5bbf264314a49034a706196, CI47262313454 success.
All PNGs and browser reports were retrieved from that CI's private-pilot-evidence
artifact15807327174; screenshots are actual Chrome158.0.8127.88/Linux production-build
captures, synthetic data only. They are not captures of the public deployment.

`result.json` adds the independently downloaded runtime ZIP checksum, local Node24
strict HTTP identity/11-asset hash verification and wrong-SHA rejection. It preserves
all three Lighthouse measurements, not just the best run.

`release.json` is the checked runtime manifest, not a claim about live assist.ge.
`production-readonly.json` is an independent HTTPS GET-only observation; no live POST.
`private-result.json` separates fixture receipts from human/real CRM acceptance.

Home mobile full-page capture has unpainted offscreen animation sections; it cannot
establish visual acceptance of that page's lower sections. Contact receipt and staff
captures separately show the critical path. Human acceptance, physical phone and
Windows performance after-measurement remain explicitly open.

No credentials, cookies, env values, database dump or real customer data are included.
