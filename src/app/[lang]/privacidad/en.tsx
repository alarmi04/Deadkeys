import Link from "@/components/Link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

const A = "text-brass underline";

export function PrivacyEn() {
  const mail = (
    <a href={`mailto:${CONTACT_EMAIL}`} className={A}>
      {CONTACT_EMAIL}
    </a>
  );

  return (
    <LegalPage
      title="Privacy"
      intro="What data is shown, where it comes from, what your browser stores and how to ask for something to be removed."
    >
      <LegalSection title="Controller and contact">
        <p>
          DeadKeys is a personal project. To exercise your rights or resolve any question about personal
          data, write to {mail}.
        </p>
      </LegalSection>

      <LegalSection title="Player data that is shown">
        <p>
          When you search for a player or open a profile, DeadKeys shows information that is already public: Steam name
          and avatar, account ID, rank, most played heroes and match history. DeadKeys{" "}
          <strong>does not store</strong> this data in its own database: it requests it on the spot from the Deadlock
          API and may keep it in a temporary server cache to avoid repeating requests.
        </p>
        <p>
          The data comes from Steam and the Deadlock API. If you want to change it at the source, edit your Steam
          profile or your account privacy settings.
        </p>
      </LegalSection>

      <LegalSection title="Data removal and rights">
        <p>
          If you are a player and do not want your profile to appear on DeadKeys, write to {mail} stating your Steam
          name or account ID. You may request access, rectification, erasure or objection to the processing of your
          data. We will reply within one month at most and, where appropriate, your profile will stop being shown.
        </p>
        <p>
          The legal basis is the legitimate interest in providing public statistics for a video game (art. 6.1.f GDPR).
          If you believe the processing is not correct, you may lodge a complaint with the supervisory authority of your
          country (in Spain, the{" "}
          <a href="https://www.aepd.es/" className={A} target="_blank" rel="noopener noreferrer">
            AEPD
          </a>
          ).
        </p>
      </LegalSection>

      <LegalSection title="Cookies, analytics and advertising">
        <p>
          With your <strong>consent</strong> (art. 6.1.a GDPR) DeadKeys uses two services of Google Ireland Limited:
          Google Analytics 4, to measure which pages are visited, and Google AdSense, to show ads. If you reject, or do
          not answer the notice, no Google script is loaded and no cookie is set.
        </p>
        <ul>
          <li>
            <strong>_ga</strong>: tells visitors apart. Expires after 2 years.
          </li>
          <li>
            <strong>_ga_*</strong>: keeps session state. Expires after 2 years.
          </li>
          <li>
            <strong>__gads, __gpi, __eoi</strong>: used by AdSense to show and measure ads and prevent fraud. Expire
            after 13 months at most.
          </li>
        </ul>
        <p>
          Google Analytics receives your IP address (anonymized), browser, device and the pages you visit. Analytics is set up
          without advertising signals. Google may transfer data to the United States under the
          safeguards it provides (EU-US Data Privacy Framework and standard contractual clauses). Analytics data is
          kept for 2 months at most.
        </p>
        <p>
          Google and its advertising partners may use cookies to show ads based on your visits to this and other sites.
          You can turn off personalization in{" "}
          <a href="https://adssettings.google.com/" className={A} target="_blank" rel="noopener noreferrer">
            Google ad settings
          </a>
          .
        </p>
        <p>
          You can change your choice at any time with the &ldquo;Cookies&rdquo; link in the footer: rejecting deletes
          the Google cookies. Your choice is stored in your browser&apos;s local storage. More information on{" "}
          <a
            href="https://policies.google.com/technologies/partner-sites"
            className={A}
            target="_blank"
            rel="noopener noreferrer"
          >
            how Google uses data
          </a>
          .
        </p>
        <p>
          The only information stored in your browser (local storage) is the tier list you build in the tier list tool,
          so it isn&apos;t lost on reload, and the last players you looked up in the tracker (name, ID and avatar), so you can
          go back to them with one click, plus which site update&apos;s news you have already seen. It stays on your
          device, is not sent to any server and you can delete it from your browser settings.
        </p>
      </LegalSection>

      <LegalSection title="Cookieless visit statistics">
        <p>
          DeadKeys uses Cloudflare Web Analytics, by Cloudflare, Inc., to count visits and measure loading speed. It
          sets no cookies, stores nothing in your browser and does not follow you across sites. Cloudflare receives the
          technical data of the visit (such as the page, the referring page, browser, device, country and loading times)
          and may process it in the United States. DeadKeys only sees aggregated statistics. The legal basis is the
          legitimate interest in knowing how much the site is used and keeping it working well (art. 6.1.f GDPR), and
          you can object by writing to {mail}.
        </p>
      </LegalSection>

      <LegalSection title="Third-party services">
        <p>
          To display the page, images are loaded from third-party servers, which receive your IP address and the usual
          technical data of a web request:
        </p>
        <ul>
          <li>Game images (heroes, items, ranks): Deadlock API.</li>
          <li>Steam avatars and patch news: Valve servers (steamstatic.com).</li>
        </ul>
        <p>
          Fonts are included in the site itself and are not downloaded from Google. The hosting provider may keep
          technical access logs (IP, date, page) for security and operational purposes.
        </p>
      </LegalSection>

      <LegalSection title="More information">
        <p>
          See{" "}
          <Link href="/acerca" className={A}>
            About
          </Link>{" "}
          to learn where the data comes from and that there is no relationship with Valve.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
