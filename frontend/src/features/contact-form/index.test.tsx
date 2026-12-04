// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ContactForm } from "./index";
import { loadTurnstile, type TurnstileApi, type TurnstileRenderOptions } from "./turnstile";

vi.mock("./turnstile", () => ({ loadTurnstile: vi.fn() }));

const SITE_KEY = "0x4AAAAAAA-test";

// Turnstile, který ověří hned po vykreslení a po resetu vydá další token (token-1, token-2…)
function stubTurnstile() {
  let issued = 0;
  let options: TurnstileRenderOptions | undefined;
  const issue = () => options?.callback(`token-${++issued}`);
  const api = {
    render: vi.fn((_container: HTMLElement, renderOptions: TurnstileRenderOptions) => {
      options = renderOptions;
      issue();
      return "widget-1";
    }),
    reset: vi.fn(() => {
      issue();
    }),
    remove: vi.fn(),
  } satisfies TurnstileApi;
  vi.mocked(loadTurnstile).mockResolvedValue(api);
  return api;
}

async function fillValidForm() {
  await userEvent.type(screen.getByLabelText("Jméno"), "Jana Nováková");
  await userEvent.type(screen.getByLabelText("E-mail"), "jana@example.cz");
  await userEvent.type(screen.getByLabelText("Zpráva"), "Dobrý den, mám dotaz.");
}

function stubFetch(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof stubFetch>, call = 0): unknown {
  return JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body));
}

describe("ContactForm", () => {
  it("prázdný formulář neodešle a ukáže chyby u povinných polí; telefon je nepovinný", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} />);

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Jméno")).toHaveAccessibleDescription("Vyplňte jméno.");
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription("Zadejte platný e-mail.");
    expect(screen.getByLabelText("Zpráva")).toHaveAccessibleDescription("Napište zprávu.");
    expect(screen.getByLabelText("Jméno")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Telefon (nepovinné)")).not.toHaveAttribute("aria-invalid");
  });

  it("neplatný e-mail zachytí už na klientu", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} />);

    await userEvent.type(screen.getByLabelText("Jméno"), "Jana");
    await userEvent.type(screen.getByLabelText("E-mail"), "jana@");
    await userEvent.type(screen.getByLabelText("Zpráva"), "Ahoj");
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription("Zadejte platný e-mail.");
    expect(screen.getByLabelText("Jméno")).not.toHaveAttribute("aria-invalid");
  });

  it("příliš dlouhý telefon zachytí už na klientu", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} />);
    await fillValidForm();

    await userEvent.type(screen.getByLabelText("Telefon (nepovinné)"), "1".repeat(41));
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Telefon (nepovinné)")).toHaveAccessibleDescription(
      "Telefon může mít nejvýše 40 znaků.",
    );
  });

  it("úspěšné odeslání pošle provozovnu a oříznuté hodnoty, vyčistí formulář a poděkuje", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} />);

    await userEvent.type(screen.getByLabelText("Jméno"), "  Jana  ");
    await userEvent.type(screen.getByLabelText("Telefon (nepovinné)"), " +420 777 123 456 ");
    await userEvent.type(screen.getByLabelText("E-mail"), "jana@example.cz");
    await userEvent.type(screen.getByLabelText("Zpráva"), "Dotaz");
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Děkujeme");
    expect(sentBody(fetchMock)).toEqual({
      location_id: 1,
      name: "Jana",
      email: "jana@example.cz",
      phone: "+420 777 123 456",
      message: "Dotaz",
      website: "",
      // Bez klíče Turnstile je ochrana vypnutá – token zůstane prázdný
      turnstile_token: "",
    });
    expect(screen.getByLabelText("Jméno")).toHaveValue("");
    expect(screen.getByLabelText("Telefon (nepovinné)")).toHaveValue("");
  });

  it("dva formuláře na stránce mají vlastní pole a každý odešle svou provozovnu", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    const { container } = render(
      <>
        <section aria-label="Sídlo">
          <ContactForm locationId={1} />
        </section>
        <section aria-label="Pobočka">
          <ContactForm locationId={null} />
        </section>
      </>,
    );
    const branch = within(screen.getByRole("region", { name: "Pobočka" }));

    await userEvent.type(branch.getByLabelText("Jméno"), "Petr");
    await userEvent.type(branch.getByLabelText("E-mail"), "petr@example.cz");
    await userEvent.type(branch.getByLabelText("Zpráva"), "Máte volný termín?");
    await userEvent.click(branch.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await branch.findByRole("status")).toBeInTheDocument();
    expect(sentBody(fetchMock)).toMatchObject({ location_id: null, name: "Petr", phone: "" });
    expect(within(screen.getByRole("region", { name: "Sídlo" })).getByLabelText("Jméno")).toHaveValue("");
    const ids = Array.from(container.querySelectorAll("[id]"), (element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("odkaz na zpracování osobních údajů vede na textovou stránku z Nastavení webu", () => {
    render(<ContactForm locationId={2} privacyPage={{ permalink: "/ochrana-osobnich-udaju", title: "Ochrana osobních údajů" }} />);

    expect(screen.getByRole("link", { name: "zpracování osobních údajů" })).toHaveAttribute(
      "href",
      "/ochrana-osobnich-udaju",
    );
  });

  it("bez stránky o ochraně údajů odkaz nevykreslí", () => {
    render(<ContactForm locationId={2} privacyPage={null} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("během odesílání tlačítko zablokuje a druhé odeslání ignoruje", async () => {
    let respond: (response: Response) => void = () => undefined;
    const fetchMock = stubFetch(() => new Promise<Response>((resolve) => (respond = resolve)));
    render(<ContactForm locationId={1} />);
    await fillValidForm();

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));
    const button = screen.getByRole("button", { name: "Odesílám…" });
    expect(button).toBeDisabled();
    button.closest("form")?.requestSubmit();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    respond(Response.json({ status: "ok" }));
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });

  it("429 oznámí překročení limitu a hodnoty ponechá", async () => {
    stubFetch(() => Response.json({ detail: "Too many requests" }, { status: 429 }));
    render(<ContactForm locationId={1} />);
    await fillValidForm();

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("příliš mnoho zpráv");
    expect(screen.getByLabelText("Jméno")).toHaveValue("Jana Nováková");
  });

  it("chyba serveru nabídne opakování", async () => {
    stubFetch(() => new Response("boom", { status: 500 }));
    render(<ContactForm locationId={1} />);
    await fillValidForm();

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("nepodařilo odeslat");
  });

  it("honeypot je skrytý přes CSS, mimo tabulátor a čtečky – a vyplněný se odešle beze změny", async () => {
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    const { container } = render(<ContactForm locationId={1} />);
    const honeypot = container.querySelector<HTMLInputElement>('input[name="website"]');

    expect(honeypot).toHaveAttribute("type", "text");
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot).toHaveAttribute("autocomplete", "off");
    expect(honeypot?.closest('[aria-hidden="true"]')).not.toBeNull();

    await fillValidForm();
    await userEvent.type(honeypot as HTMLInputElement, "https://spam.example");
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(sentBody(fetchMock)).toMatchObject({ website: "https://spam.example" });
  });

  it("s Turnstile: první focus vykreslí widget, odeslání pošle token a další odeslání nový token", async () => {
    const api = stubTurnstile();
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} turnstileSiteKey={SITE_KEY} />);

    await fillValidForm();
    expect(api.render).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLDivElement), expect.objectContaining({ sitekey: SITE_KEY }));
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Děkujeme");
    await fillValidForm();
    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(sentBody(fetchMock, 0)).toMatchObject({ turnstile_token: "token-1" });
    expect(sentBody(fetchMock, 1)).toMatchObject({ turnstile_token: "token-2" });
  });

  it("odmítnutý token (403) oznámí neúspěšné ověření a hodnoty ponechá", async () => {
    stubTurnstile();
    stubFetch(() => Response.json({ detail: "Ověření selhalo" }, { status: 403 }));
    render(<ContactForm locationId={1} turnstileSiteKey={SITE_KEY} />);
    await fillValidForm();

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("nejste robot");
    expect(screen.getByLabelText("Jméno")).toHaveValue("Jana Nováková");
  });

  it("když se Turnstile nenačte, zprávu vůbec neodešle", async () => {
    vi.mocked(loadTurnstile).mockRejectedValue(new Error("offline"));
    const fetchMock = stubFetch(() => Response.json({ status: "ok" }));
    render(<ContactForm locationId={1} turnstileSiteKey={SITE_KEY} />);
    await fillValidForm();

    await userEvent.click(screen.getByRole("button", { name: "Odeslat zprávu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("nejste robot");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
