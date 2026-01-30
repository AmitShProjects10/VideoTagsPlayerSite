#!/usr/bin/env python3
"""
Search YouTube videos by query.
Usage: python search.py <search_query>
Output: JSON array with top video results
"""

import sys
import json
from pytubefix import Search


def search_youtube(query: str, max_results: int = 5) -> dict:
    """Search YouTube and return top results."""

    try:
        search = Search(query)
        results = []

        # Get the first max_results videos
        for video in search.videos[:max_results]:
            try:
                results.append({
                    "video_id": video.video_id,
                    "title": video.title,
                    "url": video.watch_url,
                    "thumbnail_url": video.thumbnail_url,
                    "duration": video.length,
                    "author": video.author,
                    "views": video.views,
                })
            except Exception as e:
                # Skip videos that fail to load metadata
                print(f"Warning: Failed to load video: {e}", file=sys.stderr)
                continue

        return {
            "status": "success",
            "results": results,
            "query": query,
        }

    except Exception as e:
        return {
            "status": "error",
            "message": str(e),
            "query": query,
        }


def main():
    try:
        # Reconfigure stdin/stdout to use UTF-8 encoding (Python 3.7+)
        try:
            sys.stdin.reconfigure(encoding='utf-8')
            sys.stdout.reconfigure(encoding='utf-8')
        except AttributeError:
            # Fallback for older Python versions
            import codecs
            sys.stdin = codecs.getreader('utf-8')(sys.stdin.detach())
            sys.stdout = codecs.getwriter('utf-8')(sys.stdout.detach())

        # Read query from stdin to support Unicode/Hebrew text
        query = sys.stdin.read().strip()

        if not query:
            print(json.dumps({"status": "error", "message": "No query provided"}, ensure_ascii=False))
            sys.exit(1)

        result = search_youtube(query)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
