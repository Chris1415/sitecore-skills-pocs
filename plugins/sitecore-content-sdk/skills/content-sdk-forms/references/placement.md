# Placing the form on a page and setting `FormId`

Status marks as in `SKILL.md`. Placing and setting the id are writes to the environment: do them only with the operator's go, on the environment the operator named.

## 0. Check the binding before the first write

The Marketer MCP URL names no environment: the target comes from the session. Before any write, call `list_sites` and confirm the expected site is in the list. A read-back through the same MCP after a write proves nothing about which environment you wrote to.

## 1. Is the rendering offered?

- In Page builder, activated forms show on the Components tab in a Forms section **[source: docs]**.
- The stock rendering is `Form` (documented id `{62DD1639-9F28-4040-8738-C886480B2127}`, under `/sitecore/layout/Renderings/Feature/JSS Experience Accelerator/Forms/Form`) **[source: docs]**. On one site it was offered without setup, in its own group `Forms`, with no datasource template, no datasource location and no fields **[confirmed 2026-12-17]**.
- It must be in the site's Available Renderings and, where a placeholder has restrictions, in that placeholder's Allowed Controls **[source: docs]**. Check with the MCP: `get_allowed_comps_by_ph` for the target placeholder lists `Form` **[confirmed 2026-12-18]**.
- A lower-case `form` in the group `Headless Services` also exists. Its template is not readable through the MCP. Never place it **[confirmed 2026-12-17]**.

## 2. A person places it (Page builder)

Two documented paths **[source: docs]**:

- Drag the form from the Components tab, Forms section, onto the page.
- Select the component, click **Form** in the component toolbar, and choose a form in the right-hand **Sitecore Forms** pane.

Either way the author sets the `FormId` parameter there. Whether the pane lists only active forms of this site was not observed **[unproven]**.

## 3. An agent places it

1. `add_component_on_page` with the `Form` component and the placeholder. No datasource is created **[confirmed 2026-12-18]**. The call does not return the rendering uid: read the page's components afterwards (`get_components_on_page`) and take the uid of the new `Form` entry; if the page already held a `Form`, compare with a read taken before the add **[confirmed 2026-12-19, end-to-end]**.
2. Do not pass `FormId` to the MCP. `add_component_on_page` has no parameters input; a `FormId` passed as a field was dropped without an error, and `get_components_on_page` does not list `FormId` even after it is set **[confirmed 2026-12-18]**.
3. Set `FormId` with Authoring GraphQL (the MCP has no tool for rendering parameters). Read first:

```graphql
query ReadLayout($path: String!, $language: String!) {
  item(where: { path: $path, language: $language }) {
    itemId
    version
    field(name: "__Final Renderings") { value }
  }
}
```

4. In the XML, find the `<r>` whose `uid` is the rendering uid from step 1. Its `s:par` already holds an empty `FormId` key (next to keys such as `Include in schema`) **[confirmed 2026-12-18]**. Change only that key: `FormId=<form id with its suffix>`, URL-encoded like the other values. Leave every other key, every other `<r>` and the order untouched.
5. Write the whole field back. Pass the XML as a GraphQL variable, and pass the `version` you read: on a versioned field `updateItem` without `version` reports success and stores nothing (see the `content-sdk-layout-composition` skill).

```graphql
mutation SetFormId($itemId: ID!, $language: String!, $version: Int!, $xml: String!) {
  updateItem(input: {
    itemId: $itemId
    language: $language
    version: $version
    fields: [{ name: "__Final Renderings", value: $xml }]
  }) { item { field(name: "__Final Renderings") { value } } }
}
```

6. **Repeat steps 3 to 5 for every language version of the page.** `__Final Renderings` is a versioned field, so each language version has its own layout and its own `s:par`; a `FormId` set in one language is missing in the others.
7. Verify on the delivery side, not by the read-back alone, in every language: the preview layout for the page must hold the rendering as `componentName: "Form"`, `dataSource: ""`, `params: { FormId: "<id>", GridParameters: …, FieldNames: "Default" }` **[confirmed 2026-12-18]**. Check the preview layout for each language you wrote. Then open the page in a browser with a desktop user agent and check that the form appears.

   **Limit:** the preview layout query needs a context id. A build session that has none cannot fetch it **[confirmed 2026-12-19, end-to-end]**; check the placement in Page builder instead, or ask the operator to, and say in the record that the delivery-side check was not made.

## 4. The pages around the form

A form usually brings a thank-you page, a link in the footer and sometimes a new top-level page. Each one can change the site's navigation. Check them on preview before you publish. Seen on one demo site **[confirmed 2026-12-19, end-to-end]**, except the noindex and sitemap advice, which is good practice and was not measured.

- **Thank-you page.** Create it as a child of the form page. Hide it from navigation with the SXA `NavigationFilter` field, set it to noindex and keep it out of the sitemap (use the site's own fields for both; check the rendered `robots` meta and the sitemap after publish).
- **Hidden child, visible chevron.** Edge `hasChildren` ignores `NavigationFilter`. A nav that trusts `hasChildren` gives the form page a dropdown chevron that opens an empty menu. Fix it in the nav code: for each item that reports children, read its children and keep the chevron only when a visible one exists. `content-sdk-navigation-component` covers building the nav itself.
- **Success redirect.** In the Forms builder, submit action "Redirect to URL" with the thank-you page's full live `https://` URL (see the redirect trap in `SKILL.md`). A live sign-up then lands on the thank-you page and reaches the webhook.
- **A new top-level page changes the header.** One more item can overflow the header at laptop width and fold it into the phone menu; end-to-end tests that read the published nav then fail. Look at the header at common widths on preview, and run those tests, before you publish.
- **Footer link.** A footer link list is often a multilist field set per language: set it in every language version of the footer datasource, or the link is missing in the other languages (see `sitecoreai-content-composition`).
- **Privacy page.** Name the form's third parties (`security-and-privacy.md` § 1) on the site's privacy page before the form goes live.

## 5. Publish

The page follows normal publishing: an unpublished page with the form answered 404 on live **[confirmed 2026-12-18]**. The form's own state (active, archived) is separate from the page's publish state. Whether a form that is active but whose page was never republished after a form change shows the change is **[unproven]**.

## 6. Remove

Remove the rendering from the page with the MCP (`remove_component_on_page`) or in Page builder. Archiving the form does not remove it from pages: an archived active form keeps working there **[source: docs]**.
