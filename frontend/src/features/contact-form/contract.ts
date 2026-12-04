import type { paths } from "@/generated/api";

import type { ContactRequest, ContactResponse } from "./schema";

// Jen kontrola typů (tsc), žádný kód: požadavek a odpověď formuláře musí přesně odpovídat endpointu
// backendu z OpenAPI (src/generated/api.ts). Změna Pydantic schématu bez úpravy schema.ts = chyba typecheck.
type Operation = paths["/api/forms/contact"]["post"];
type ApiRequest = Required<Operation["requestBody"]["content"]["application/json"]>;
type ApiResponse = Operation["responses"][200]["content"]["application/json"];

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;

export type ContactApiContract = [Assert<Same<ContactRequest, ApiRequest>>, Assert<Same<ContactResponse, ApiResponse>>];
