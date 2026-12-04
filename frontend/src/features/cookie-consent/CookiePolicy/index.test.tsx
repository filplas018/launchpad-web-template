// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CookiePolicy } from ".";

describe("CookiePolicy", () => {
  it("s GTM vyjmenuje ukládané cookies a nabídne změnu souhlasu", () => {
    render(<CookiePolicy gtmEnabled />);

    const names = screen.getAllByRole("row").slice(1).map((row) => row.querySelector("td")?.textContent);
    expect(names).toEqual(["cookie-consent (localStorage)", "promo-banner (localStorage)", "_ga, _ga_<ID>", "_gcl_au"]);
    expect(screen.getByText(/EU-US Data Privacy Framework/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nastavení cookies" })).toBeInTheDocument();
    expect(screen.queryByText(/nepoužívá analytické ani reklamní cookies/)).toBeNull();
  });

  it("bez GTM uvede, že web nic se souhlasem neukládá, a nic nevyjmenovává", () => {
    render(<CookiePolicy gtmEnabled={false} />);

    expect(screen.getByText(/nepoužívá analytické ani reklamní cookies/)).toHaveTextContent("promo-banner");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("button", { name: "Nastavení cookies" })).toBeNull();
  });
});
