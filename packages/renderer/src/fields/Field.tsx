import type { BlockType } from "@formline/form-core/runtime";
import { ChoiceField } from "./ChoiceField";
import { DropdownField } from "./DropdownField";
import { FileField } from "./FileField";
import { RatingField } from "./RatingField";
import { ScaleField } from "./ScaleField";
import { TextField } from "./TextField";
import { YesNoField } from "./YesNoField";
import type { FieldProps } from "./types";

/** Renders the input for any block type. Statements have no input. */
export function Field(props: FieldProps<BlockType>) {
  const { block } = props;
  switch (block.type) {
    case "short_text":
    case "long_text":
    case "email":
    case "phone":
    case "url":
    case "number":
    case "date":
      return <TextField {...(props as FieldProps<typeof block.type>)} block={block} />;
    case "multiple_choice":
      return <ChoiceField {...(props as FieldProps<"multiple_choice">)} block={block} />;
    case "dropdown":
      return <DropdownField {...(props as FieldProps<"dropdown">)} block={block} />;
    case "yes_no":
      return <YesNoField {...(props as FieldProps<"yes_no">)} block={block} />;
    case "rating":
      return <RatingField {...(props as FieldProps<"rating">)} block={block} />;
    case "scale":
      return <ScaleField {...(props as FieldProps<"scale">)} block={block} />;
    case "file_upload":
      return <FileField {...(props as FieldProps<"file_upload">)} block={block} />;
    case "statement":
      return null;
  }
}
