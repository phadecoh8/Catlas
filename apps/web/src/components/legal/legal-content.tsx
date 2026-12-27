import Link from 'next/link';

type LegalSectionProps = {
  title: string;
  children: React.ReactNode;
};

function LegalSection({
  title,
  children,
}: LegalSectionProps) {
  return (
    <section className="grid gap-2">
      <h2 className="font-[var(--font-heading)] text-xl font-bold">
        {title}
      </h2>
      <div className="mt-2 grid gap-3 text-sm leading-7 text-[var(--color-muted)]">
        {children}
      </div>
    </section>
  );
}

export function PrivacyPolicyContent() {
  return (
    <article className="grid gap-6">
      <p className="text-sm leading-7 text-[var(--color-muted)]">
        This Privacy Policy explains how Catlas collects, uses, stores and
        protects personal information when you use the Catlas website, student
        app, dashboards and campus navigation services. Catlas is operated by
        Fadero Joshua, the founder of Catlas. We handle personal information in
        line with the Nigeria Data Protection Act 2023 and other applicable
        law.
      </p>
      <p className="text-sm text-[var(--color-muted)]">
        Last updated: 24 December 2026
      </p>

      <LegalSection title="Information we collect">
        <p>
          We collect information you give us when you join the waitlist,
          subscribe to the newsletter, create an account, use the app, or send
          feedback. This may include your name, email address, phone number,
          school, faculty, department, level, JAMB registration number, matric
          number, profile photo and feedback messages.
        </p>
        <p>
          When you use campus navigation or nearby-building features, we may
          ask for your device location. Location access is optional and only
          used when you allow it in your browser or device settings. We use
          your location to show the nearby places you request and to label your
          current position on the map.
        </p>
        <p>
          We also collect limited technical information such as browser type,
          device information, error logs, and security and audit records needed
          to operate and protect the service. We do not store your password in
          plain text; authentication is handled by Supabase Auth.
        </p>
      </LegalSection>

      <LegalSection title="How we use information">
        <ul className="grid list-disc gap-1 pl-5">
          <li>To create and manage your account and sign you in.</li>
          <li>
            To confirm your enrollment with your school and show the content
            for your school, faculty, department and level.
          </li>
          <li>
            To provide campus search, maps, walking routes and nearby-building
            results.
          </li>
          <li>
            To deliver school updates, announcements, events, class updates and
            assignments that apply to you.
          </li>
          <li>
            To send newsletter emails you have confirmed and to manage
            unsubscribe requests.
          </li>
          <li>
            To review feedback and reported problems and to keep the service
            secure.
          </li>
          <li>To comply with legal obligations and enforce our terms.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Lawful basis">
        <p>
          We rely on your consent for optional features such as location
          access and newsletter emails, on the need to provide the service for
          account and campus features, and on our legitimate interests in
          keeping Catlas safe and reliable. You can withdraw consent at any
          time for optional features without affecting the core service.
        </p>
      </LegalSection>

      <LegalSection title="School and dashboard access">
        <p>
          Catlas is designed around schools. A School dashboard account can
          review student enrollment records and manage campus information for
          its own school. Faculty, HOD and class governor accounts see only the
          scope assigned to them. A user of one school cannot access another
          school&apos;s data.
        </p>
      </LegalSection>

      <LegalSection title="Service providers and sharing">
        <p>
          We use trusted service providers to run Catlas, including Supabase
          (authentication and database), Vercel (hosting), Cloudinary (image
          storage), Sendliberty (email delivery), and OpenStreetMap, OSRM or
          OpenRouteService (maps and walking routes). If an AI assistant
          feature is enabled, it may use a Google Gemini API service; personal
          data is not sent to the AI service. These providers process
          information only as needed to provide their services to Catlas.
        </p>
        <p>
          We may disclose information if required by law, to protect the
          rights and safety of users or Catlas, or as part of a lawful
          reorganisation. We do not sell personal information.
        </p>
      </LegalSection>

      <LegalSection title="Retention">
        <p>
          We keep account and school records for as long as your account is
          active or as needed to provide the service, meet legal requirements,
          resolve disputes and keep security records. You can delete your own
          account from the account settings. Some minimal audit and security
          records may be kept after deletion where required by law or for
          legitimate security purposes.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          We use access controls, row-level security, server-side validation
          and scope checks to protect personal information. No online service
          is completely secure, so please use a strong password and keep your
          account details private.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          Subject to applicable law, you may request access to, correction of,
          or deletion of your personal information, object to or restrict
          certain processing, withdraw consent, and request a copy of your
          information. You can also complain to the Nigeria Data Protection
          Commission. To exercise your rights, use the account settings or
          contact us through the Help and Feedback options in the app.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and local storage">
        <p>
          Catlas uses cookies or local browser storage for sign-in sessions,
          theme preferences and settings such as low data mode. We do not use
          advertising cookies. You can clear local storage in your browser, but
          some features may stop working.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>
          Catlas is intended for higher institution students, staff and
          visitors. If you are under the age required to consent to data
          processing in your jurisdiction, use Catlas only with the permission
          of a parent or guardian.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          We may update this policy as Catlas develops. We will post the
          updated policy on this page and change the date above. For privacy
          questions or requests, contact us through the Help and Feedback
          options in the app or through the contact options on the Catlas
          website.
        </p>
      </LegalSection>
    </article>
  );
}

export function TermsOfServiceContent() {
  return (
    <article className="grid gap-6">
      <p className="text-sm leading-7 text-[var(--color-muted)]">
        These Terms of Service govern your use of the Catlas website, student
        app, dashboards and campus navigation services. By creating an account,
        joining the waitlist or using Catlas, you agree to these terms. If you
        do not agree, do not use Catlas.
      </p>
      <p className="text-sm text-[var(--color-muted)]">
        Last updated: 24 December 2026
      </p>

      <LegalSection title="About Catlas">
        <p>
          Catlas helps students and visitors find campus locations, see
          building information and follow walking routes. Catlas is operated by
          Fadero Joshua. Catlas is a campus navigation aid, not an emergency,
          safety, accessibility or official campus service.
        </p>
      </LegalSection>

      <LegalSection title="Accounts and eligibility">
        <p>
          You must provide accurate information when creating an account and
          keep your login details secure. Student accounts may need approval by
          the School dashboard account for your school. Dashboard accounts are
          created by the permitted parent dashboard and each account can only
          create the child roles assigned to it. Temporary passwords must be
          changed at first login.
        </p>
        <p>
          You are responsible for activity under your account. Tell us
          immediately if you believe your account has been accessed without
          permission.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>You agree not to:</p>
        <ul className="grid list-disc gap-1 pl-5">
          <li>Use Catlas for unlawful, harmful or misleading purposes.</li>
          <li>
            Attempt to access another school, dashboard, account or scope you
            are not authorised to use.
          </li>
          <li>
            Upload viruses, scrape the service, overload the maps or services,
            or bypass security controls.
          </li>
          <li>
            Post content that is abusive, defamatory, discriminatory or that
            violates another person&apos;s privacy or intellectual property.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="School dashboards and content">
        <p>
          School, Faculty, HOD and class governor dashboards can post
          announcements, events, class updates and assignments within their
          assigned scope. The person who posts content is responsible for it.
          We may remove content or restrict accounts that breach these terms or
          put users at risk.
        </p>
        <p>
          Class updates and assignments are visible only to students in the
          matching department and level. Announcements and events are visible
          within the scope chosen by the authorised poster.
        </p>
      </LegalSection>

      <LegalSection title="Maps, routes and location">
        <p>
          Map tiles and walking routes come from third-party map services.
          Campus information and routes may be incomplete or change without
          notice. Always follow official signs and campus instructions, and use
          your own judgement about accessibility, safety and travel time. Do
          not rely on Catlas while walking in traffic or in an emergency.
        </p>
      </LegalSection>

      <LegalSection title="Newsletter and messages">
        <p>
          Newsletter subscription uses a confirmation email. You can
          unsubscribe at any time using the link in each newsletter email.
          School announcements, events, class updates and assignment notices
          are part of the campus service and are shown to the students in the
          relevant scope.
        </p>
      </LegalSection>

      <LegalSection title="Account deletion and termination">
        <p>
          You can delete your own account from the account settings. We may
          suspend or close accounts that breach these terms, harm the service
          or create legal risk. Deletion does not remove content that schools
          or other users have already seen or copied, and minimal records may
          be kept where required by law.
        </p>
      </LegalSection>

      <LegalSection title="Intellectual property">
        <p>
          Catlas, its logo, design and software belong to the founder or are
          used with permission. The Catlas licence allows others to fork and
          build on the project only if they credit Catlas as the parent
          project. You may not copy Catlas branding or present Catlas as your
          own service.
        </p>
      </LegalSection>

      <LegalSection title="Disclaimers and limitation">
        <p>
          Catlas is provided on an &quot;as is&quot; and &quot;as
          available&quot; basis. To the extent permitted by law, we do not
          promise that the service will always be available, accurate or
          error-free. We are not responsible for indirect or consequential
          loss arising from use of Catlas. Nothing in these terms limits rights
          that cannot be limited under Nigerian law.
        </p>
      </LegalSection>

      <LegalSection title="Changes and governing law">
        <p>
          We may update these terms as Catlas develops. We will post changes on
          this page and update the date above. These terms are governed by the
          laws of the Federal Republic of Nigeria. If you have questions about
          these terms, contact us through the Help and Feedback options in the
          app.
        </p>
      </LegalSection>

      <p className="text-sm text-[var(--color-muted)]">
        See also our{' '}
        <Link
          className="font-semibold text-[var(--color-primary)] underline"
          href="/privacy-policy"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </article>
  );
}
