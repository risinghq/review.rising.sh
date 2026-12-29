import "./scan.css";

import { Button } from "@risinghq/ui/solid/button";
import { createSignal } from "solid-js";

import type { ReadChunk } from "../src/contract.ts";

export function Scan(props: { chunk: ReadChunk }) {
  const [viewer, setViewer] = createSignal<HTMLDialogElement>();
  const [zoom, setZoom] = createSignal(1);
  const path = () => "/scan/" + props.chunk.id;
  const label = () => "Escaneo de la página " + props.chunk.page;

  const enlarge = () => {
    setZoom(1);
    viewer()?.showModal();
  };

  return (
    <>
      <button type="button" class="scan" aria-label={`Ampliar escaneo de la página ${props.chunk.page}`} onClick={enlarge}>
        <img
          src={path()}
          alt={label()}
          width={props.chunk.width ?? undefined}
          height={props.chunk.height ?? undefined}
          loading="lazy"
          decoding="async"
        />
      </button>
      <dialog ref={setViewer} class="scan-viewer" aria-label={label()}>
        <div class="scan-tools">
          <Button aria-label="Alejar" disabled={zoom() === 1} onClick={() => setZoom(zoom() - 1)}>−</Button>
          <span aria-live="polite">{zoom()}×</span>
          <Button aria-label="Acercar" disabled={zoom() === 4} onClick={() => setZoom(zoom() + 1)}>+</Button>
          <Button onClick={() => viewer()?.close()}>Cerrar</Button>
        </div>
        <div class="scan-detail" tabindex={0}>
          <img src={path()} alt={label()} loading="lazy" style={{ width: zoom() * 100 + "%" }} />
        </div>
      </dialog>
    </>
  );
}
