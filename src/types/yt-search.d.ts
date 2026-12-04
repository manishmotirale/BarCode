declare module "yt-search" {
  export interface VideoSearchResult {
    videoId: string;
    title: string;
    seconds: number;
    url?: string;
    author?: {
      name?: string;
      url?: string;
    };
  }

  export interface SearchResult {
    videos: VideoSearchResult[];
  }

  function ytSearch(query: string): Promise<SearchResult>;
  export default ytSearch;
}
