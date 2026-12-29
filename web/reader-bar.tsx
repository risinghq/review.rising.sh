import "./reader-bar.css";

import { SegmentedControl } from "@risinghq/ui/solid/choice";
import type { JSX } from "@solidjs/web";

const views = [
  { value: "both", label: "Comparar" },
  { value: "scan", label: "Original" },
  { value: "text", label: "Texto" },
];

export function ReaderBar(props: { children: JSX.Element; view: string; onView: (view: string) => void }) {
  return (
    <div class="reader-bar">
      {props.children}
      <SegmentedControl aria-label="Vista" options={views} value={props.view} onValueChange={(value) => props.onView(value ?? "both")} />
    </div>
  );
}
