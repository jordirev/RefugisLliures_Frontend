# Compliment del RGPD i la LOPDGDD

Document intern. Resum de la revisió del 27/12/2026 de l'app i del servidor. No substitueix la revisió d'un advocat.

> **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** depèn de configuració externa.

## Registre d'activitats de tractament (art. 30 RGPD, art. 31 LOPDGDD)
Responsable: Jordi Reverter. Sense DPO: no és obligatori per a aquest tractament (art. 37 RGPD, art. 34 LOPDGDD) **[INFERÈNCIA]**.

| Tractament | Dades | Base (art. 6) | Destinataris | Termini |
|---|---|---|---|---|
| Compte i sessió | Correu, nom d'usuari, idioma, avatar, UID, proveïdor d'accés | Contracte (b) | Google (Firebase Auth), Neon, Render, Cloudflare | Fins a eliminar el compte |
| Edat mínima | Que s'ha confirmat, quan i amb quin llindar. La data de naixement no es desa | Obligació legal (c), art. 8 RGPD i 7 LOPDGDD | Neon, Render | Fins a eliminar el compte |
| Contingut i activitat | Experiències, dubtes, respostes, reformes, propostes, preferits, visitats, fotos i vídeos | Contracte (b) | Neon, Render, Cloudflare i, el que es publica, els altres usuaris | Fins que s'esborra |
| Visites previstes | Refugi, dia i nombre de persones. Els altres només veuen el total | Contracte (b) | Neon, Render | 12 mesos |
| Moderació | Denúncies, avisos, infraccions, bloquejos | Obligació legal (c, DSA) i interès legítim (f) | Neon, Render, Cloudflare; autoritats si escau | 24 mesos; mitjans retirats, 6 mesos; abús de menors, 5 anys |
| Seguretat | Registre d'accions, codi fet a partir de la IP o el compte, veredicte d'App Check | Interès legítim (f) | Neon, Upstash, Google (App Check, Play Integrity), Render | 12 mesos; codis, 30 dies |
| Notificacions | Token del mòbil, tipus silenciats | Consentiment (a) | Google (FCM), Neon | Fins a tancar la sessió, eliminar el compte o 270 dies sense connexió; Google, fins a 180 dies més |
| Mapa | La IP i la zona que es mira, directes del telèfon al servidor de mapes | Contracte (b) | OpenStreetMap, OpenTopoMap | El d'aquests serveis **[NO VERIFICAT]** |
| Suport | Correu i el que s'hi escriu | Interès legítim (f) | Proveïdor del correu | Per decidir |

Mesures de seguretat (art. 32): TLS, RLS per usuari a la base de dades, fotos privades amb enllaços d'una hora, eliminació de les metadades de les fotos, sessió xifrada al telèfon, límit de peticions, App Check, registre d'accions i registres sense IP ni UID sencers.

## Identificació del titular
- **RGPD, art. 13**: sempre s'ha de dir qui és el responsable i com contactar-hi. L'app en publica el nom i `refugislliuresapp@gmail.com`. No demana el NIF.
- **LSSI, art. 10**: demana nom, domicili, correu i NIF, però només als serveis que són una activitat econòmica per a qui els presta (annex, lletra a). Una app gratuïta, sense anuncis, compres, subscripcions ni patrocinis no ho sembla **[INFERÈNCIA]**.
- Si algun dia s'hi guanyen diners, caldrà publicar el domicili i el NIF, i Google Play també ensenyarà l'adreça.

## Drets (art. 12 a 22)
| Dret | Com |
|---|---|
| Accés i portabilitat | Configuració → Informació → «Baixar les meves dades» (PDF per llegir-ho, i JSON per a la portabilitat de l'art. 20), o per correu |
| Rectificació | Editar el perfil i el que s'ha publicat |
| Supressió | Configuració → «Eliminar el compte», també a la pantalla de l'edat. Inclou l'identificador del mòbil a Google |
| Retirar el consentiment | Configuració → «Notificacions», o el permís del telèfon |
| Limitació i oposició | Per correu |
| Decisions automatitzades | Els bloquejos automàtics els revisa una persona si es demana (`unblock_user` al backend) |

S'ha de respondre en un mes. Qui ha perdut l'accés al compte ha de demostrar que és seu, per exemple escrivint des del correu amb què es va registrar.

## Violació de seguretat (art. 33 i 34)
1. Aturar-la: canviar les claus afectades, revocar les sessions i, si cal, parar l'API.
2. Apuntar què ha passat, quan, quines dades i quanta gent. S'ha d'apuntar sempre, encara que no s'hagi de notificar.
3. Si hi pot haver risc per a les persones, notificar-ho a l'AEPD (sede.aepd.gob.es) en **72 hores** des que se'n té constància.
4. Si el risc és alt, avisar també els afectats, amb paraules clares i sense esperar.

## Avaluació d'impacte (art. 35)
No sembla obligatòria **[INFERÈNCIA]**: no hi ha categories especials, perfils, seguiment de la ubicació ni gran escala. L'app pot tenir usuaris de 16 i 17 anys, que és un dels criteris de la llista de l'AEPD, però cal que se'n compleixin dos o més. S'ha de tornar a valorar si s'activa la detecció automàtica d'abús de menors amb un tercer, si s'hi afegeix ubicació en temps real o si creix molt.

## Pendent: només ho pot fer el responsable
- [ ] **Engegar les purgues diàries** del backend (TECH_DEBT R18 i U3). Ara estan parades i els terminis d'aquesta taula no es compleixen sols.
- [ ] Guardar una còpia dels contractes d'encarregat del tractament (art. 28) de Google, Neon (Databricks), Render, Cloudflare i Upstash. Ja són dins de les condicions estàndard de cada servei i no s'han de signar; a Google Cloud, mirar si «IAM i administració → Privacitat» demana acceptar-lo. Comprovar la regió de cadascun i si són al Marc de Privacitat de Dades UE-EUA **[NO VERIFICAT]**.
- [ ] Publicar la política de privacitat en una web, que Google Play també demana.
- [ ] Confirmar amb l'advocat que l'app no és una activitat econòmica (vegeu «Identificació del titular»).
- [ ] Confirmar amb un advocat si les proves de contingut il·legal greu s'han de conservar 5 anys, com ara, o lliurar-les a les autoritats i no guardar-les. Els fitxers s'esborren amb la seva denúncia.
- [ ] Revisió d'un advocat, sobretot dels terminis i de l'evidència d'abús de menors.
