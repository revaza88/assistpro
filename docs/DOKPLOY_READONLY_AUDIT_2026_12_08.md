# Dokploy — ავტორიზებული წაკითხვითი აუდიტი, 8 დეკემბერი 2026

მომხმარებელი პირადად შევიდა `https://host.marte.team`-ზე და შემოწმების გაგრძელება
მხოლოდ წაკითხვით მოითხოვა. დადასტურდა არსებული `assist.ge` პროექტი/production,
website `pUwwUggxlSMtbimkuuNPh` და Compose `7dFwmynNZPZifsaMys4O0`.
პანელი Dokploy v0.31.8-ია. სხვა პროექტები არ შემოწმებულა.

**წინა „პანელზე წვდომა არ გვაქვს“ ბლოკერი ამ სესიაში დაიხურა.** ქვემოთ დარჩენილი
საკითხები კონფიგურაციის/გამოშვების გადაწყვეტილებებია და არა პანელის ბმულის ძებნა.
Save, Deploy, Rebuild, Restart, Stop, upload, restore, ტერმინალის ბრძანება,
საჯარო POST ან ბაზის SQL არ შესრულებულა. აპლიკაციის კოდი/Main უცვლელია.

## 1. Build, deployment და გაშვებული იმიჯი

| ფაქტობრივი პარამეტრი | წაკითხული მნიშვნელობა |
|---|---|
| Provider/repository/branch | GitHub / `revaza88/assistpro` / `main` |
| Build path / trigger | `/` / On Push |
| Autodeploy / clean cache | ჩართული / გამორთული |
| Build type | **Nixpacks**, არა repository Dockerfile |
| Nixpacks / Node / npm build plan | v1.41.0 / nodejs20.19.5 / npm9 |
| Node-ის აშკარა pin | `NIXPACKS_NODE_VERSION=20` |
| Install | `npm install --include=optional && npm install --no-save @rollup/rollup-linux-x64-gnu@4.24.4` |
| Build / Start | `npm run build` / `npm start` |
| PORT / HOST | `3500` / `0.0.0.0` |
| დომენი | assist.ge, `/`, upstream3500, Let's Encrypt |
| ბოლო დასრულებული deployment | Done; `64551e2ace95e563e6a3266d422e6f22d926e5d3` (PR9), ხანგრძლივობა4m57s |
| Build-ის release log | `Release identity: unavailable; source unverified` |
| Build-ის შედეგად ჩაწერილი image | `sha256:2967a01c0a7f8de4cb6b9ca776d00c4c7bc0be83caf6f1a64966000a3f4b1f3b` |
| Running website image ID | **ზუსტად იგივე SHA**, reference `assistpro-xd6gmn:latest` |
| კონტეინერი | `assistpro-xd6gmn.1.k35el6zacid6a7e4k38t3jrya`, running, restart0 |
| შექმნა / გაშვება | 2026-11-27T12:29:13Z |

Deployment ჩანაწერი → build image → running image კავშირი პანელით/ჟურნალით/inspect-ით
დადასტურდა. ეს ბევრად უფრო ძლიერი მტკიცებულებაა, ვიდრე მარტო healthy გვერდი.
თუმცა აპლიკაციის მკაცრი Git წარმომავლობა ცალკე რჩება: `/release.json` commit/tree/dirty
კვლავ null-ია. რვავე initial asset საკუთარ manifest-ს bytes/SHA-256-ით ემთხვევა.
არ ითქვას, რომ null tree/dirty დადასტურებულ clean source-ს ნიშნავს ან PR10 საჯაროდ დგას.

Website-ის UI/runtime env სახელებში არ ჩანს `RELEASE_COMMIT`, `RELEASE_TREE`,
`RELEASE_DIRTY`, `DATABASE_URL` ან `POSTGRES_TEST_DATABASE_URL`. საიდუმლო env მნიშვნელობები
არ შენახულა. Deployment webhook, მომხმარებლის email/cookie და raw inspect არ ქვეყნდება.

### რა დასტურდება მიზეზზე

Node20 runtime შემთხვევითი ძველი cache-ის ვარაუდი აღარ არის: რეალურ env-ში20 pinned-ია
და build plan-შიც20 გამოიყენება. Repository-ის Node24 Dockerfile არ არის არჩეული builder.
Release metadata ვერ მიიღება მიმდინარე build-ის მიერ: ეს თვით build-ის ჟურნალშიც წერია.
სწორი SHA/tree/dirty trusted checkout/build ეტაპიდან უნდა გადაიცეს; მუდმივი SHA env-ში
ხელით ჩაწერა ან აუდიტის შესუსტება გამოსწორება არ არის.

## 2. PostgreSQL და აპლიკაციის კავშირი

- `assistge-assistinfrastructure-gkq85y-postgres-1`: running/healthy, restart0.
- Image `postgres:17-bookworm`; `PG_VERSION=17.12-1.pgdg12+1` (კონტეინერის package env;
  ახალი `SELECT version()` არ გაშვებულა). Image ID850a2f…0a9e087.
- named volume `assistge-assistinfrastructure-gkq85y_postgres-data` დადასტურებულად
  მიმაგრებულია `/var/lib/postgresql/data`-ზე.
- Secret bind read-only-ა; `POSTGRES_PASSWORD_FILE` გამოიყენება, მნიშვნელობა არ წაკითხულა.
- Published port bindings `{}`; private network
  `assistge-assistinfrastructure-gkq85y_assist-private`.
- ლიმიტები512MiB/1CPU. Health probe `pg_isready` exit0: accepting connections.
- Website-ის inspect-ში **Mounts=[]**; ქსელები მხოლოდ `dokploy-network` და `ingress`.
  PostgreSQL-ის private ქსელს არ იზიარებს; DB env არ არის.

ამგვარად PostgreSQL ინფრასტრუქტურა და მისი მუდმივი volume არსებობს, მაგრამ website-ის
საწარმოო მიერთება/მონაცემთა მუდმივი მიღება არ არის დადასტურებული. უცნობია ბაზის
მიმდინარე schema/row counts/როლები: raw მონაცემები ან SQL არ წაგვიკითხავს. ცარიელი
ბაზის 27 ნოემბრის ანგარიში დღევანდელი row count-ის მტკიცებულებად არ გამოგვიყენებია.
Website-ის ლოკალურ FileStorage-ზე საჯარო მიღება არ ჩაირთოს: ამ running კონტეინერს
მუდმივი data mount არ აქვს. საჯარო ფორმა ამ შემოწმებაშიც disabled დარჩა.

Website inspect-ის Config.User ცარიელია და HostConfig.Memory=0. ეს არის დასაზუსტებელი
runtime hardening/resource პარამეტრები; რეალური process UID ცალკე არ გაზომილა.

## 3. Backup — რა შემოწმდა რეალურად

- backup container `ba16f9dd53bd`: running/healthy, restart0.
- named volume `assistge-assistinfrastructure-gkq85y_postgres-backups` → `/backups`;
  secret bind read-only. სხვა anonymous data mount official PostgreSQL image-ისაა;
  ის PostgreSQL სერვერის მთავარ named data volume-ად არ ჩაითვალოს.
- რეალური command ადასტურებს `pg_dump -Fc`, `pg_restore --list`, `umask077`,
  `last-success` marker-ს,86400-წამიან ინტერვალს და14-დღიან retention-ს.
- Healthcheck marker-ის სიახლეს1500წუთის ფარგლებში ამოწმებს; ბოლო probe exit0.
- Logs-ში11 ყოველდღიური `Backup completed at` ჩანაწერია,27ნოემბრიდან7დეკემბრამდე.
  ბოლო: **2026-12-07T12:17:17Z = 7 დეკემბრის16:17:17, თბილისის დროით**.
- Container Files-ის **მხოლოდ directory listing**-ში `/backups`-ზე11 `.dump` და
  `last-success` ფაილი ჩანს. ბოლო archive: `assistpro-20261207T121716Z.dump`.
- არქივის შიგთავსი არ გახსნილა/ჩამოტვირთულა; ზომა/ჰეში ხელახლა არ გამოთვლილა.
  ჟურნალში არქივის listing-validation არის, მაგრამ **ახალი restore არ შესრულებულა**.
- ამ Compose-ის Dokploy Backups: `No backups configured`; Volume Backups:
  `No volume backups`; Schedules: `No scheduled tasks`. Sidecar-ის შიდა sleep loop
  დამოუკიდებელია Dokploy Schedules-ისგან და ცარიელი ჩანართი მის გამორთვას არ ნიშნავს.
- სხვა პროვაიდერზე/off-site backup **ამ სერვისის პანელში არ არის კონფიგურირებული**.
  პანელის გარეთ შესაძლო ხელით/სხვა host-ით ასლების არსებობა არ შემოწმებულა.

Health-monitor კონტეინერიც running/healthy-ა. მისი healthy სტატუსი არც PostgreSQL-ის
მონაცემების restore-ს და არც ადამიანისათვის შეტყობინების მიწოდებას არ ამტკიცებს.

## 4. დახურული და დარჩენილი საკითხები

| საკითხი | სტატუსი |
|---|---|
| სწორი Dokploy/project/service და authenticated წვდომა | დადასტურდა |
| რეალური builder/Node20 pin/install/start ბრძანება | დადასტურდა |
| უკანასკნელი source commit/build image/running image კავშირი | დადასტურდა პანელის დონეზე |
| runtime release commit/tree/dirty და clean build | კვლავ გასასწორებელია, არ შეცვლილა |
| მუდმივი PG volume/private network/health და backup files | დადასტურდა |
| website-ის PG მიერთება/მუდმივი data mount | არ არის მოქმედ running კონფიგურაციაში |
| live schema/least-privilege roles/რეალური data reconciliation | არ შემოწმებულა SQL-ით |
| off-site recovery/სხვა ჰოსტზე restore/RPO/RTO | არ დასტურდება ადგილობრივი sidecar-ით |

### შემდეგი მოქმედებები — ჯერ მხოლოდ განხილვისთვის

1. შეთანხმდეს არსებული website service-ის კონკრეტული build diff: Node24,
   lockfile-ზე დაფუძნებული install (CI უკვე npm ci-ს იყენებს), ძველი no-save Rollup
   override-ის მოხსნა და trusted Git metadata-ის დინამიკური მიწოდება. Nixpacks-ის
   ცვლილება ან არსებული შემოწმებული Dockerfile-ის არჩევა მხოლოდ ცალკე თანხმობით.
   Nixpacks1.41/Node24 კონფიგურაცია ცალკე private staging-ზე უნდა შემოწმდეს; repository
   Dockerfile CI-ის წარმატება რეალური Nixpacks ცვლილების წარმატებად არ გამოცხადდეს.
2. შეინახოს **ახლა დადასტურებული ძველი image ID და env-ის დაცული snapshot** როგორც
   rollback საფუძველი. Tag `latest` მარტო არასაკმარისია. ამ აუდიტს ახალი rollback image
   არ დაუპინავს/არ შეუქმნია და საიდუმლო env-ის ასლი არ გაუტანია.
3. მხოლოდ ნებადართულ staging-ზე მომზადდეს production storage configuration,
   საერთო private network, migrator/runtime როლები და ინდივიდუალური IdP/MFA.
   Existing test-only guard არ მოიხსნას და სატესტო მომხმარებლები live-ში არ გადაიტანოთ.
4. DB-ის schema/როლების/ზომის/backup digest-ის დამატებითი შემოწმებისთვის საჭიროა
   **დაცული read-only SQL/host inspection გზა**, პაროლის გამოქვეყნების გარეშე.
   Restore მოითხოვს ცალკე ნებადართულ staging DB/ჰოსტს: live ბაზაზე არ შესრულდეს.
5. მფლობელმა დაამტკიცოს retention/off-site ადგილი/დაშიფვრის პასუხისმგებელი/RPO/RTO,
   შემდეგ შესრულდეს სხვა ჰოსტზე რეალური restore rehearsal და ჩანაწერების შეჯერება.

მომხმარებლის #1 მიღება ძალაშია; ახალი მიმღების არჩევა საჭირო არ არის. Public
chat/intake/indexing/notifications-ის ან main/deploy-ის ნებართვა ამ აუდიტით არ გაცემულა.
ფაქტობრივი HTTP და sanitized panel მონაცემები: [მტკიცებულებები](qa/2026-12-08-dokploy/).
