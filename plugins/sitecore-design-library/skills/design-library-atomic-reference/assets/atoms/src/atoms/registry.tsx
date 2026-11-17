"use client";

import { defineAtomsRegistry } from "@sitecore-content-sdk/nextjs/atoms";

import { Button } from "@/components/atoms/button/button";
import { Container } from "@/components/atoms/container/container";
import { DateText } from "@/components/atoms/date/date";
import { Heading } from "@/components/atoms/heading/heading";
import { Icon } from "@/components/atoms/icon/icon";
import { Image } from "@/components/atoms/image/image";
import { TextLink } from "@/components/atoms/link/link";
import { NumericInput } from "@/components/atoms/number/number";
import { Paragraph } from "@/components/atoms/paragraph/paragraph";
import { Stack } from "@/components/atoms/stack/stack";
import { PlainText } from "@/components/atoms/text/text";

import { catalog } from "./catalog";

export const registry = defineAtomsRegistry(catalog, {
  components: {
    Button: ({ props }) => <Button {...props} />,
    Heading: ({ props }) => <Heading {...props} />,
    Paragraph: ({ props }) => <Paragraph {...props} />,
    Image: ({ props }) => <Image {...props} />,
    Number: ({ props }) => <NumericInput {...props} />,
    Stack: ({ props, children }) => <Stack {...props}>{children}</Stack>,
    Container: ({ props, children }) => <Container {...props}>{children}</Container>,
    Icon: ({ props }) => <Icon {...props} />,
    Date: ({ props }) => <DateText {...props} />,
    Link: ({ props }) => <TextLink {...props} />,
    Text: ({ props }) => <PlainText {...props} />,
  },
  actions: {},
});
