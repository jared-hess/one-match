import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageShell } from '../components/PageShell';
import { SupportEmail } from '../components/SupportEmail';

function Policy({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="policy">
      <Link to="/">Return to DateJared</Link>
      <PageShell title={title} description="Effective December 8, 2026">
        {children}
      </PageShell>
      <footer>
        <Link to="/terms">Terms of Service</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/child-safety">Child safety standards</Link>
        <Link to="/delete-data">Request account deletion</Link>
      </footer>
    </article>
  );
}

export function PrivacyPage() {
  return (
    <Policy title="Privacy Policy">
      <p>
        DateJared is a dating service for people 18 or older. This policy covers the Android app and
        website.
      </p>
      <h2>Your account and profile</h2>
      <p>
        Google provides sign-in. We receive your account identifier, email address and basic Google
        profile information. We store your display name, age confirmation, terms acceptance and the
        city you enter. You can add photos, a bio, dating preferences, an ideal first date and a
        social link. Photos are uploaded as selected and may include embedded metadata.
      </p>
      <h2>Likes, matches and messages</h2>
      <p>
        We record likes and passes, match decisions, conversation history, message contents, read
        status and timestamps so that discovery and messaging work. The person who receives your
        interest can review your profile, photos and activity and keep private notes about the
        interaction. Messages are visible to the people in the conversation.
      </p>
      <h2>Who handles this information</h2>
      <p>
        The people running DateJared can access account and interaction records to operate the
        service, handle requests and address abuse. Our authentication, hosting and storage
        providers process data on our behalf. Google also supplies fonts. When your device contacts
        a service, that service receives connection details such as your IP address and browser
        information.
      </p>
      <p>
        DateJared does not sell personal data or use it for targeted advertising. We may disclose
        information when required by law or to address a safety threat.
      </p>
      <h2>Android notifications</h2>
      <p>
        If you turn on alerts, we associate your device’s notification token with your account and
        use Google Firebase Cloud Messaging to deliver message and match notifications. These
        contain account and conversation identifiers so a tap opens the right chat. Message text and
        names are omitted from alerts. You can turn them off in Settings. Signing out removes this
        device from your account’s notification list.
      </p>
      <h2>Location and security</h2>
      <p>
        We ask for your general city only. The app does not request device location. Connections to
        our hosted services use HTTPS. Access rules limit access to account records and uploaded
        member photos. Your device stores a sign-in session so you can stay signed in.
      </p>
      <h2>Keeping and deleting data</h2>
      <p>
        We keep your account, profile and dating activity while your account is active. You can edit
        your profile in Settings or{' '}
        <Link to="/delete-data">request deletion of your account and associated data</Link> from the
        app or the web. Uninstalling the app leaves your account active.
      </p>
      <p>
        After verifying a deletion request, we remove the account, profile, uploaded member photos,
        likes, matches, private notes and conversations from the active service. We may retain
        records needed to resolve a safety report or meet a legal obligation for as long as that
        purpose requires. Residual copies may remain in backups until they are overwritten. Deleting
        DateJared leaves your Google account intact.
      </p>
      <h2>Contact and choices</h2>
      <p>
        For questions about your data, access or correction requests, or help with deletion,{' '}
        <SupportEmail subject="Privacy request">contact DateJared</SupportEmail>. We may ask you to
        verify account ownership. When you contact us we use your reply address and the details you
        provide to handle your request.
      </p>
    </Policy>
  );
}

export function TermsPage() {
  return (
    <Policy title="Terms of Service">
      <p>
        These terms apply when you use DateJared to create a profile, discover people or exchange
        messages.
      </p>
      <h2>Who can join</h2>
      <p>
        You must be 18 or older and legally able to enter into this agreement. Give accurate
        information about your age and identity. Keep access to your account secure.
      </p>
      <h2>Your photos and messages</h2>
      <p>
        You keep ownership of what you share. By submitting it, you give DateJared permission to
        store, display and transmit it as needed to run and moderate the service. Only share content
        you have the right to use, including permission from people whose private information or
        images appear in it.
      </p>
      <h2>Community standards</h2>
      <p>
        Respect consent and disengage when someone asks you to stop. Harassment, threats, stalking,
        hate, impersonation, scams, spam, sexual solicitation, explicit imagery and sharing intimate
        images without consent are prohibited. Do not post another person’s private information or
        use the service for illegal activity.
      </p>
      <p>
        DateJared prohibits child sexual abuse and exploitation. Our{' '}
        <Link to="/child-safety">child safety standards</Link> explain how to report a concern.
      </p>
      <h2>Safety and moderation</h2>
      <p>
        You decide whether to share contact details or meet in person. A profile or match is no
        guarantee of identity, safety or compatibility. To report a profile, photo or message,{' '}
        <SupportEmail subject="Safety report">contact the safety team</SupportEmail> with enough
        detail to identify the interaction. We may remove content, restrict access or close accounts
        for violating these terms.
      </p>
      <h2>Leaving DateJared</h2>
      <p>
        You can <Link to="/delete-data">request account deletion</Link> at any time. Our{' '}
        <Link to="/privacy">Privacy Policy</Link> explains what we collect, who can see it and what
        happens when you leave.
      </p>
    </Policy>
  );
}

export function ChildSafetyPage() {
  return (
    <Policy title="Child safety standards">
      <p>
        DateJared is for adults. Anyone under 18 is prohibited from creating a profile or using the
        service.
      </p>
      <h2>What is prohibited</h2>
      <p>
        DateJared prohibits child sexual abuse and exploitation, including grooming, sextortion,
        trafficking, soliciting sexual contact with a minor, and creating, requesting or
        distributing child sexual abuse material.
      </p>
      <h2>Report a concern</h2>
      <p>
        If you encounter a suspected underage account or exploitation,{' '}
        <SupportEmail subject="Child safety report">
          contact DateJared about child safety
        </SupportEmail>
        . Include the profile name, approximate time and where it happened. Do not download, attach
        or forward suspected abuse material. If someone is in immediate danger, contact local
        emergency services.
      </p>
      <h2>How reports are handled</h2>
      <p>
        We review reports, remove confirmed abuse material, restrict offending accounts and report
        confirmed material to the National Center for Missing &amp; Exploited Children or the
        appropriate regional authority as required by law.
      </p>
    </Policy>
  );
}
