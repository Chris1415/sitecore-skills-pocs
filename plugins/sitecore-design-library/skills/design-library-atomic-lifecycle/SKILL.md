---
name: design-library-atomic-lifecycle
description: "Changes or removes an activated low-code component: new document plus ComponentRef repoint, CDN staleness, item-by-item delete, orphaned documents. Undocumented workarounds, beta. Use after activation. Not first-time builds."
license: Apache-2.0
compatibility: "@sitecore-content-sdk/nextjs 3.0.0-beta.atoms, measured on stamp 20261104151713. Environment automation client with Authoring GraphQL access."
metadata:
  author: Christian Hahn
  version: "0.1.1"
  status: beta
  verified: "2026-11-05: change route seen working in Design Studio and on a live-context render; delete route on a throwaway component; one environment."
---

# Change or remove an activated component

**Everything here is an `[UNDOCUMENTED]` workaround** (U2–U4 on the reference skill's facts page). Locking is by design: Sitecore's [Activate a component](https://doc.sitecore.com/sai/en/users/sitecoreai/design-components/design-studio/activate-a-component.html) page says the name and section cannot change after activation, activated variants cannot be removed, and deleting one means asking a developer. The public API has no route for changing a layout or deleting. These routes worked on one environment on one day, and could stop working. Prefer building a new component when that is cheap. Use a test environment first.

**The documented option is a new variant.** Design Studio's "Create variant" on an active component, then "**Save variant** to save the variant of an active component, or **Activate** to activate the component and its new variant" ([Generate variants of a component with AI](https://doc.sitecore.com/sai/en/users/sitecoreai/design-components/design-studio/generate-variants-of-a-component-with-ai.html)). In the activation dialog, "draft variants that are not activated are automatically deleted": tick every variant to keep. How a page picks a variant is documented too: `ComponentRef` holds `|`-separated document paths, the last path segment is the variant name, and the `fieldNames` rendering parameter selects one, falling back to `default`. It adds a variant rather than changing the existing one, and whether it writes `ComponentRef` for a low-code component is not yet measured. Check the render too: on stamp 20261105114751 the SDK reads lower-case `fieldNames` while Sitecore delivers `FieldNames`, so a saved second variant may still render the default. Try it before these workarounds.

## What the documented API does not do

| Call | Result |
|---|---|
| `PATCH /components/drafts/{id}` after activation | 404: the draft is gone |
| `PATCH /components/{id}` with `name`, `description` | Works |
| `PATCH /components/{id}` with `variants` | **200, and nothing changes** |
| `PATCH /components/{id}` with `settings.MMSCodeUrl` | Stored, but **pages and Studio keep the old document** |
| `DELETE /components/{id}` | 405 |

## Change the layout

What a page and Studio read is the rendering item's `ComponentRef`.

1. **New draft for the document only:** `POST /components/drafts` with `type: "Hosted"`, then `PATCH` with `variants[].code`. Never activate it.
2. **Get its path** from `GET /components/drafts`, and read the document back (`design-library-atomic-build`).
3. **Repoint the rendering** with Authoring GraphQL:
   ```graphql
   mutation { updateItem(input: { itemId: "<componentId>",
     fields: [{ name: "ComponentRef", value: "<path>" }] }) { item { itemId } } }
   ```
4. **Keep the API in step:** `PATCH /components/{id}` with `{ "settings": { "MMSCodeUrl": "<path>" } }`.
5. **Delete the helper draft:** `DELETE /components/drafts/{draftId}`. Its document stays served.
6. **Republish** before expecting the change on live, since the path travels in the layout.

Changing a field set is not covered: the document can only bind fields the template has. Adding a field means changing the content type as well. The docs say Design Studio's Configuration mode changes the content model of an active component and saves it at once ("Model a component in Design Studio"), and the Content Types API manages fields; neither was tried on a low-code component.

## Why a new path every time

A kept draft can be saved again, and the store does change. But the plain URL, which is the one the SDK fetches, kept serving the old copy (`cf-cache-status: HIT`, `max-age=86400`). A cache-busted read showed the new content. The old copy had cleared about 15 minutes later in one observation; do not rely on that. A new path is correct immediately.

## Remove a component

Find what activation made, then delete with Authoring GraphQL `deleteItem`, in this order. A template refuses while anything uses it, including its own standard values.

1. Remove it from every page first, or those pages break.
2. The rendering, by component id. It leaves the API list and the placeholder's allowed list at once.
3. The mock: `/sitecore/system/Settings/Foundation/Design Library/Data Sources/Mock-<Name>`.
4. The data folder: `<site>/Data/<Name> Folder`, after checking it holds no content you need.
5. The variants item: `<site>/Presentation/Headless Variants/<Name>`.
6. The parameters template: `<Name> Rendering Parameters`.
7. For the folder template and the data template: their `__Standard Values` first, then the template.
8. Remove the id from the group's `Renderings` field under `<site>/Presentation/Available Renderings/<group>`. Deleting the rendering leaves it dangling.

Templates sit under `/sitecore/templates/Feature/<group>/`. `permanently: false` sends items to the recycle bin.

**The document stays.** It is still served after its draft or component is gone, and no route to remove it is known. Treat documents as public and permanent: no secrets in them, ever.

## Consider this first

- **Existing pages point at the old component.** With a new component rather than a change, swap it on each page.
- **Keep the document in git**, since no API returns history. That makes a rebuild cheap.
- **Serialization:** these items live on the CM. Whether your serialization modules cover them is your call (`sitecoreai-serialization`).
