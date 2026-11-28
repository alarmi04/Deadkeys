import { notFound } from "next/navigation";

/** Cualquier ruta que no exista cae aquí para mostrar el 404 con el diseño y el idioma de la web. */
export default function UnknownPage() {
  notFound();
}
