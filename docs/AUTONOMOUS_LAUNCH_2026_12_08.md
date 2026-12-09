# ავტონომიური გამოშვების მიმდინარე მდგომარეობა

რეალური PostgreSQL metadata-ს წვდომის ბლოკერი ამავე დავალებაში დაიხურა existing
compose container Terminal-ით: [sanitized evidence](qa/2026-12-08-launch/postgres-metadata.json).
17.12/7550kB; user schemas მხოლოდ public/0 base tables; assist_intake არ არსებობს;
assist_runtime/migrator/backup არ არსებობს. Owner assistpro superuser-ია; app-ში
მისი credential-ის გამოყენება დაუშვებელია. ssl=off/log_statement=none; მონაცემები,
პაროლი ან archive არ წაკითხულა. PGOPTIONS read-only+timeout და BEGIN READ ONLY /
ROLLBACK შესრულდა, DDL/GRANT/restore არა. შესაბამისად SQL metadata-სთვის ახალ
წვდომას აღარ ვითხოვთ; production schema/roles/identity activation მაინც ღიაა.

ახალი მომხმარებლის ინსტრუქცია main merge-სა და უსაფრთხო გამოშვებას პირობითად
უშვებს. ძველი „ნებისმიერ შემთხვევაში არ merge“ ისტორიული შეზღუდვა ამ ინსტრუქციით
შეიცვალა; staging/rollback/წვდომის პირობები არ მოხსნილა. საჯარო intake/AI/indexing/
notifications კვლავ მხოლოდ საკუთარი მზადყოფნის მიღების შემდეგ შეიძლება ჩაირთოს.

ეს ნებართვა ასახულია executable review bundle-ის hosting authorization-შიც.
Production storage/IdP/off-site/real-AI ბარიერები კრძალავს შესაბამისი ფუნქციების
ჩართვას, მაგრამ ყველა მათგანის გამორთულ მდგომარეობაში შენარჩუნებისას სტატიკური
საიტის უსაფრთხო core release-ს თავისთავად არ ბლოკავს. Core release-ის აუცილებელი
ბარიერებია რეალური host snapshot/rollback/staging/provenance და ზუსტი CI.

სამუშაო ხე დასაწყისში სუფთა იყო; latest PR10 head2cdd23c, main64551e2.
ახალი ავტორის სამუშაო არ გამოვლენილა და არ გადაწერილა. ეტაპობრივი რეესტრი:
[LAUNCH_STATE_2026_12_08.json](LAUNCH_STATE_2026_12_08.json).

## რეალურად შემოწმებული წვდომა

Dokploy-ის არსებული სესია მოქმედია. Website ისევ main/Nixpacks/Node20/PORT3500-ზეა;
სერვისი assistpro-xd6gmn Running/Up10Days. Server Terminal კვლავ Authentication failed-ს
აჩვენებს. Connection settings არ შეცვლილა, SSH key/authorized_keys არ დამატებულა.
ლოკალურ გარემოში SSH config/მოქმედი agent არ არის ხელმისაწვდომი.

ალტერნატიული **არსებული application Docker Terminal** გაიხსნა და მხოლოდ pwd,
command -v docker,id,df -h შესრულდა: app container UID0, Docker client არ არის;
root filesystem102G/52G available. ეს არ არის ჰოსტის shell ან მთელი ჰოსტის capacity
benchmark. Website-ს host mounts არ აქვს. Docker Images UI იძლევა View/Delete-ს,
არა დამოწმებულ image export/retention გზას. Registry/build server None; HA disabled.
ამ გზით host snapshot ვერ დადასტურდა. Docker/SSH socket, privileged helper,
ნებართვების გაფართოება ან ახალი ანგარიში არ შექმნილა.

## დასრულებული დამოუკიდებელი კოდური ნაბიჯი

`scripts/capture-host-rollback.mjs --capture` არის კონკრეტული capture-only ხელსაწყო
უკვე უფლებამოსილი ადმინისტრატორისთვის, **არსებულ ჰოსტზე clean reviewed checkout-იდან**:

```sh
node scripts/capture-host-rollback.mjs --capture
```

იგი მოითხოვს Linux/root/ადგილობრივ Unix Docker context-ს და ზუსტად ერთ მიმდინარე
assistpro-xd6gmn container-ს. სხვა app/project/stopped container უარყოფილია. არ აძლევს
თავის თავს root/SSH უფლებას. `/etc/dokploy/assist-release-rollback/capture-<random>/`
იქმნება0700 რეჟიმით; config/service/image inspect ინახება0600 ფაილში, არა stdout-ში.
ძველი image ID იღებს ახალ owned rollback tag-ს; image save/load ჰეშითა და ზუსტი ID-ით
მოწმდება. მიმდინარე container ისევ იმავე image-ით Running უნდა დარჩეს. receipt მხოლოდ
ამ შემოწმებების შემდეგ იქმნება. Archive/config **არ ატვირთოთ GitHub-ში ან ჩატში**.

ეს capture არ ცვლის image-ს გაშვებულ სერვისზე, build/provider/env-ს, SSH-ს ან DB-ს;
არ არის traffic rollback-ის სრული რეპეტიცია. Production receipt ჯერ არ არსებობს.
მისი წარმატებული შესრულების შემდეგაც საჭიროა Dokploy provider/env/domain snapshot-ის
შეჯერება და უკან დასაბრუნებელი image/config mapping, სანამ live switch შესრულდება.

იგივე helper ჩართულია უკვე არსებულ CI private-staging-ში: მხოლოდ შემთხვევითი
assist-private-proof-* პროექტის Node24 container-ზე save/load, image hash და current
container continuity რეალურად გამოიცდება. Protected config/archive არ იტვირთება
artifact-ში; მხოლოდ sanitized rehearsal summary შედის result.json-ში. დროებითი tag
იშლება მხოლოდ ამ იზოლირებული პროექტის cleanup-ში; production capture ინახება.

## გაშვების დარჩენილი მიმდევრობა

1. არსებული host authorization ამუშავდეს დამატებითი წვდომის თვითნებური შექმნის გარეშე.
2. შეიქმნას actual production capture receipt და protected Dokploy settings snapshot.
3. დამტკიცებულ private staging-ზე exact candidate/Node24/identity/assets/HTTPS გზა და
   მისივე exact-head CI მიღებულ იქნეს. Loopback CI HTTPS-ის ჰოსტინგურ მიღებად არ ჩაითვალოს.
4. მხოლოდ შემდეგ merge/release: არსებული Dockerfile/npm ci/dynamic build args,
   PORT3500/domain შენარჩუნებით; disabled public flags აშკარად შემოწმდეს.
5. HTTPS/health/release identity/hashes/გვერდები შემოწმდეს, პრობლემისას გამოიყენოს
   წინასწარ დამოწმებული image/config rollback; DB volumes არ შეეხოს.

ახლა გაშვება **No-Go**, რადგან host capture/ჰოსტინგური staging/rollback წინაპირობები
დაუდასტურებელია. GitHub merge არსებული autodeploy-ის გამო ამ ეტაპზე არ შესრულდეს.
დანარჩენი source/SQL/encrypted-recovery/provider benchmark მზადყოფნის პაკეტი
შენარჩუნებულია. IdP/MFA, real AI budget/data terms და ნებადართული off-site target
არარსებობის გამო შესაბამისი ფუნქციები რჩება გამორთული; #1-ის მიღება არ მეორდება.

საბოლოო exact commit/CI/artifacts განახლდება PR10-ის ზედა ჩანაწერში. ისტორიული
ტესტები ახალ CI-ს არ ენაცვლება; Windows RAM/ფიზიკური მოწყობილობა კვლავ ღიაა.
