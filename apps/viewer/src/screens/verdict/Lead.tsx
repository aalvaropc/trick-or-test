/** The Lead (14.7, 14.8): one paragraph of the sentences, or nothing when there are none. */
export function Lead({ sentences }: { sentences: string[] }) {
  if (sentences.length === 0) return null;
  return <p className="verdict__lead">{sentences.join(" ")}</p>;
}
