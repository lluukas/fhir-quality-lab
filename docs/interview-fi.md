# Haastatteluun valmistautuminen

Tämä on tekoälyavusteisesti laadittu lähtötoteutus. Älä esitä sitä kokonaan itse kirjoittamanasi tai väitä oppineesi jotakin, mitä et ole vielä harjoitellut. Käy lähdekoodi läpi ja toteuta vähintään yksi oma jatkokehitys ennen projektin esittelyä.

## 60 sekunnin esittely (muokkaa omaksesi)

"FHIR Quality Lab on kokeilu terveydenhuollon datan laadun tarkastamiseen. Tarkastusmoottori etsii synteettisistä FHIR-resursseista esimerkiksi rikkoutuneet potilasviittaukset, puuttuvat mittaustiedot ja ristiriitaiset yksiköt.

Valitsin ongelman, koska rakenteeltaan virheellinen tai eri tavoin koodattu sairaaladata voi aiheuttaa ongelmia analytiikassa ja koneoppimisessa. Toteutuksessa kiinnostavinta on kaksivaiheinen tarkastus: ensin indeksoidaan resurssit Map-tietorakenteeseen, sitten ratkaistaan viittaukset ilman sisäkkäistä koko aineiston läpikäyntiä. Sama logiikka toimii selaimessa ja komentorivillä.

Rajasin demon synteettiseen dataan. Se ei ole täydellinen FHIR-validaattori eikä arvioi potilaiden terveydentilaa."

## Harjoittele nämä

- Avaa src/audit.js. Piirrä käsin Map, johon tallennetaan Patient/demo-1 ja sen entry-indeksi.
- Miksi kaksi läpikäyntiä ei ole O(n²)? Mikä on Mapin keskimääräinen hakuaika ja lisätilan tarve?
- Miksi duplikaatti tekee potilasviittauksesta monitulkintaisen?
- Miksi nolla ei tarkoita puuttuvaa mittausarvoa?
- Miksi FHIR-yhteensopivuus ei yksin takaa datan laatua?
- Miksi virheen löytäminen ja datan automaattinen korjaaminen on erotettu?
- Miksi varoitus ei välttämättä estä aineiston lataamista?
- Miten sama audit-funktio voidaan liittää CI/CD-putkeen?
- Miten arvioisit tulosta oikeassa sairaalaympäristössä ilman oikeiden potilastietojen paljastamista?

## Oma pieni jatkokehitys (1–2 tuntia)

1. Lisää uusi testitapaus: havainto viittaa potilaaseen, jota ei ole kokoelmassa, ja muokkaa testiaineistoa niin että potilas lisätään viimeiseksi.
2. Lisää audit.js:ään oma tarkastussääntö esimerkiksi projektin edellyttämälle effectiveDateTime-kentälle. Dokumentoi nimenomaan, että tämä on paikallinen sovellusehto, ei yleinen FHIR-vaatimus.
3. Kirjoita testi sekä hyväksytylle että hylätylle arvolle ja suorita npm test.
4. Lisää muutos omaan committiin sekä lyhyt perustelu README:hen.

## Kolmen minuutin demo

1. Avaa mixed-quality batch. Selitä 10/16 puhdasta resurssia, kolme virhettä ja kolme varoitusta.
2. Valitse rikkinäinen potilasviittaus ja näytä JSON-polku.
3. Vaihda duplicate identities -tilaan ja selitä identiteetin yksikäsitteisyyden merkitys.
4. Vaihda clean batch -tilaan ja näytä 100 %. Korosta, ettei tulos mittaa kliinistä kelpoisuutta.
5. Avaa yksi testi ja näytä, että tarkastaminen on toistettavaa.
