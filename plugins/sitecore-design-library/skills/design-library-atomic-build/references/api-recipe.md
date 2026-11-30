# API recipe: payloads as measured

From a browser capture of Design Studio plus a replay with an environment automation client (2026-11-05). `Authorization: Bearer <JWT>` on every call. Component calls use `https://edge-platform.sitecorecloud.io/authoring/api/v1`; Agent API calls use `https://edge-platform.sitecorecloud.io/stream/ai-agent-api/api/v1`.

## Create the draft

```http
POST /components/drafts
{ "name": "MyComponent", "displayName": "My component", "description": "",
  "type": "Hosted", "renderingHost": "<rendering host name>" }
```

`renderingHost` is the site's rendering host name: the `RenderingHost` field of the site's Site Grouping item (`/sitecore/content/<collection>/<site>/Settings/Site Grouping/<site>`), read through Authoring GraphQL. It equals the `renderingHosts.<key>` name in the head app's `xmcloud.build.json`; how it is set: `content-sdk-website-build-flow`. An empty field means the site has no editing host yet: fix that first. The response holds the draft `id`.

## Fields, name and group

```http
PATCH /components/drafts/{id}
{ "name": "MyComponent", "displayName": "My component", "description": "",
  "category": { "id": "", "name": "My group", "path": "" },
  "contentModel": { "name": "MyComponent", "description": "", "fieldGroups": [
    { "name": "Section 1", "sortOrder": 100, "fields": [
      { "name": "link", "type": "General Link", "helperText": "", "value": null,
        "source": null, "sortOrder": 100, "validationRules": [] } ] } ] } }
```

`category`: an empty `id` with a new `name` creates the group. To reuse a group, pass its `id` from `GET /component-categories`.

## Layout

```http
PATCH /components/drafts/{id}
{ "variants": [ { "name": "Default", "code": "<the document, JSON as a string>" } ] }
```

`GET /components/drafts/{id}` returns `code` as the document. `GET /components/drafts` returns it as the store path (`api/media/v2/delivery/<guid>/component/<draftId>/default`). The path keeps the **draft** id after activation, so it does not match the component id.

## Read back `[UNDOCUMENTED]`

```http
GET https://edge-platform.sitecorecloud.io/mms/<path>
```

Anonymous, `text/plain`, `public, must-revalidate, max-age=86400`. A fresh path is safe to compare. A path you wrote before may return a stale copy (`cf-cache-status: HIT`).

## Activate

```http
POST /components/drafts/{id}/activation
{ "availability": { "sites": ["<siteId>"], "placeholders": [], "pageModels": [] },
  "variantNames": ["Default"] }
→ { "componentId": "…", "contentModelId": "…" }
```

## Mock data source `[UNDOCUMENTED]` (U1)

```http
POST /datasources/mocks?siteId=
{ "componentIds": "<componentId>", "defaultValues": "<JSON as a string>" }
→ 201, empty body
```

`defaultValues`, as Studio sends it:

```json
{ "Single-Line Text": { "text": "This is a short text field" },
  "Multi-Line Text": { "text": "This is a long text field, where you can write multiple paragraphs" },
  "Rich Text": { "text": "This is a rich text field, where you can apply text styling, such as <strong>bold</strong>, <i>italic</i>, or <u>underline</u>" },
  "General Link": { "href": "", "text": "This is a link", "type": "external" },
  "Number": { "text": "0.00" }, "Integer": { "text": "0" },
  "Date": { "text": "2026-01-01" }, "Datetime": { "text": "2026-01-01T00:00" },
  "Image": { "alt": "", "mediaId": "" }, "File": { "id": "" } }
```

## Upload an image (Agent API)

```http
POST /assets/upload   (multipart)
file: <binary>
upload_request: { "name": "my-image", "itemPath": "Project/<collection>/<site>",
                  "language": "en", "extension": "png", "siteName": "<site>" }
→ 201 { "success": true, "mediaItem": { "id": "…", "embedUrl": "…", "dimensions": "480 x 320" } }
```

`itemPath` is the **existing parent folder**. The id is at `mediaItem.id`.

## Place on a page (Agent API)

```http
POST /pages/{pageId}/components
{ "componentRenderingId": "<componentId>", "placeholderPath": "headless-main",
  "componentItemName": "MyComponent-1", "language": "en",
  "fields": { "link": "<link text=\"Read more\" linktype=\"external\" url=\"https://example.com\" />" } }
```

Send a stable `x-sc-job-id` header on a sequence, so it can be reverted (`sitecoreai-agent`).

## What Studio also calls, and an agent can skip

- `POST /components/parse` with `type: "nextjs-pages"`: returned 500 in every captured session, and Studio carried on.
- `GET /settings/fieldsDefaults`, `GET /languages`, `GET /sites/{id}/hierarchy/{id}`, `GET /components/{id}/metadata`: read-only, for its own panels. `metadata` is useful to check that `settings.mockDataSource` is linked.
- CM `POST /sitecore/api/ssc/horizon/query` for `jssEditingSecret`, then the editing host's `POST /api/editing/render?mode=library-metadata`: its preview. An agent checks the real page instead.
