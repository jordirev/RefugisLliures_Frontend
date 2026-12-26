# Referència — `ExperienceService` i hooks d'experiències

> Migrat i actualitzat des de l'antiga `README/EXPERIENCE_SERVICE.md` (octubre 2026). Document fill de [flows/11-experiences.md](../flows/11-experiences.md), que conté el diagrama i els bugs.
> Llegenda: **[FET]** comprovat al codi · **[INFERÈNCIA]** deducció · **[NO VERIFICAT]** no confirmable des del frontend.

## Fitxers
```
src/services/ExperienceService.ts        crides a l'API (retorna DTOs)
src/services/dto/ExperienceDTO.ts        ExperienceDTO i respostes
src/services/mappers/ExperienceMapper.ts mapExperienceFromDTO
src/hooks/useExperiencesQuery.ts         hooks React Query (mapegen DTO → Experience)
src/models/index.ts                      interfície Experience
```

## Model
```ts
interface Experience {
  id: string;
  refuge_id: string;
  creator_uid: string;
  modified_at: string;            // el DTO diu "DD/MM/YYYY"; format real: [NO VERIFICAT], vegeu flows/11
  comment: string;
  images_metadata?: ImageMetadata[];
}
```

## Endpoints (tots amb Bearer via `apiClient`)
| Mètode del servei | Endpoint | Cos | Resposta |
|---|---|---|---|
| `getExperiencesByRefuge(refugeId)` | `GET /api/experiences/?refuge_id={id}` | — | `{ experiences: ExperienceDTO[] }` |
| `createExperience({refuge_id, comment, condition})` | `POST /api/experiences/` | JSON `{refuge_id, comment, condition}` (`condition` 0-3 obligatori; 403 `user_blocked`/`age_not_confirmed` → `ApiError`) | `{ experience, message? }` |
| `updateExperience(id, {comment?, condition})` | `PATCH /api/experiences/{id}/` | JSON `{comment, condition}` (403 `user_blocked`/`age_not_confirmed` → `ApiError`) | `{ experience?, message? }` |
| `deleteExperience(id)` | `DELETE /api/experiences/{id}/` | — | `{ success, message }` |

- Els fitxers (`PreparedMediaFile[]`, de `useMediaUpload().pickMedia`) van a part, quan l'experiència ja existeix: `useSendExperience()` la crea i després puja els fitxers amb `useSendMedia()` (`target: 'experience'`; intents → PUT R2 → confirm). Sense connexió, tot plegat va a la [bústia de sortida](../ARCHITECTURE.md#sense-connexió).
- **Eliminar una foto d'una experiència** no es fa amb aquests endpoints sinó amb el de media del refugi: `DELETE /api/refuges/{id}/media/{key}/` (`RefugeMediaService.deleteRefugeMedia`, vegeu [flows/09](../flows/09-refuge-photos-gallery.md)).
- El backend ja no accepta multipart a `POST`/`PATCH /api/experiences/` (només JSON; els camins antics s'han retirat): els fitxers només van per `upload-intents`.

## Errors (llança `Error` amb missatge en català) [FET]
| Operació | Status → missatge per defecte (si el backend no envia `error`) |
|---|---|
| Llistar | 400 "El refuge_id és requerit" · 404 "Refugi no trobat" · altres `Error {status}` · xarxa "No s'han pogut carregar les experiències" |
| Crear | 400 "Dades invàlides" · 401 "No autenticat" · 404 "Refugi no trobat" · xarxa "No s'ha pogut crear l'experiència" |
| Actualitzar | 400 · 401 · 403 "No tens permisos per editar aquesta experiència" · 404 "Experiència no trobada" · xarxa "No s'ha pogut actualitzar l'experiència" |
| Eliminar | 401 · 403 "No tens permisos per eliminar aquesta experiència" · 404 |

El frontend gestiona el 403; amb la feature `images` el backend comprova la propietat a update/delete i als intents (`not_owner`).

## Hooks (`src/hooks/useExperiencesQuery.ts`)
Clau de llista: `queryKeys.refugeExperiences(refugeId)` = `['experiences', 'refuge', refugeId]`.

| Hook | Ús | Efecte a la cache en `onSuccess` |
|---|---|---|
| `useExperiences(refugeId)` | `const { data, isLoading, error } = useExperiences(id)` | — |
| `useCreateExperience()` | `mutateAsync({ refuge_id, comment, condition })` | l'afegeix al principi de la llista; invalida `['users','detail']` |
| `useUpdateExperience()` | `mutateAsync({ experienceId, refugeId, request: { comment, condition } })` | substitueix l'experiència si la resposta la porta |
| `useDeleteExperience()` | `mutateAsync({ experienceId, refugeId })` | la treu de la llista; invalida refugi, media, llista de refugis i usuari |

No són optimistic updates: escriuen a la cache després de la resposta.

```tsx
const { data: experiences } = useExperiences(refugeId);
const picker = useMediaPicker();
const sendExperience = useSendExperience();

const onSubmit = async (comment: string) => {
  const { queued, mediaFailed } = await sendExperience({ refuge_id: refugeId, comment, condition }, picker.files);
};
```
