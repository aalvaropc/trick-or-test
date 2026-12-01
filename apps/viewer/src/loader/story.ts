import storyJson from "../../data/story.json";

export type LineLink = { text: string; path: string; line: number; lineText: string };
export type PathLink = { text: string; path: string };
export type CommitLink = { text: string; commit: string };
export type LinkEntry = LineLink | PathLink | CommitLink;

export type StoryEntry = {
  repositoryAddress: string;
  repositoryBranch: string;
  brokenHeading: string;
  plainWords: string;
  removed: string;
  testsSuffix: string;
  testsCommit: CommitLink;
  oneInputOpening: string;
  noticed: {
    paragraph: string;
    sourceLink: LineLink;
    emphasis?: string;
    followUp: string;
    testLink: LineLink;
    commitLink: CommitLink;
  };
  neitherRemovesGuard: string;
  builtInKiro: { opening: string; entries: { link: LinkEntry; description: string }[] };
};

export type Story = Readonly<Record<string, StoryEntry>>;

export const committedStory: Story = storyJson;
