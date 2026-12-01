import { ibmPlexSansLicence, imFellEnglishLicence, jetBrainsMonoLicence } from "../fonts/licences";

export function FontLicences() {
  return (
    <details>
      <summary>Font licences</summary>
      <p>
        The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under
        the SIL Open Font License 1.1.
      </p>
      <h2>IM Fell English</h2>
      <pre data-licence="im-fell-english">{imFellEnglishLicence}</pre>
      <h2>JetBrains Mono</h2>
      <pre data-licence="jetbrains-mono">{jetBrainsMonoLicence}</pre>
      <h2>IBM Plex Sans</h2>
      <code className="font-licences__text" data-licence="ibm-plex-sans">
        {ibmPlexSansLicence}
      </code>
    </details>
  );
}
