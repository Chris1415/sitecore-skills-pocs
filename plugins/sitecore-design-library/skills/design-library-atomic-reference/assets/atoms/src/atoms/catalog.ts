import { defineAtomsCatalog } from "@sitecore-content-sdk/nextjs/atoms";

import { buttonCatalogDefinition } from "@/components/atoms/button/button.schema";
import { containerCatalogDefinition } from "@/components/atoms/container/container.schema";
import { dateCatalogDefinition } from "@/components/atoms/date/date.schema";
import { headingCatalogDefinition } from "@/components/atoms/heading/heading.schema";
import { iconCatalogDefinition } from "@/components/atoms/icon/icon.schema";
import { imageCatalogDefinition } from "@/components/atoms/image/image.schema";
import { linkCatalogDefinition } from "@/components/atoms/link/link.schema";
import { numberCatalogDefinition } from "@/components/atoms/number/number.schema";
import { paragraphCatalogDefinition } from "@/components/atoms/paragraph/paragraph.schema";
import { stackCatalogDefinition } from "@/components/atoms/stack/stack.schema";
import { textCatalogDefinition } from "@/components/atoms/text/text.schema";

export const catalog = defineAtomsCatalog({
  version: "1.0.0",
  stylingSolution: "tailwind",
  components: {
    Button: buttonCatalogDefinition,
    Heading: headingCatalogDefinition,
    Paragraph: paragraphCatalogDefinition,
    Image: imageCatalogDefinition,
    Number: numberCatalogDefinition,
    Stack: stackCatalogDefinition,
    Container: containerCatalogDefinition,
    Icon: iconCatalogDefinition,
    Date: dateCatalogDefinition,
    Link: linkCatalogDefinition,
    Text: textCatalogDefinition,
  },
  actions: {},
});
