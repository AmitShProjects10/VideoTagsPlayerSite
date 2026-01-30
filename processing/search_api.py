#!/usr/bin/env python3
"""
Search YouTube videos using YouTube Data API v3.
This is used for non-ASCII queries (Hebrew, Arabic, etc.)
Usage: python search_api.py <api_key> <search_query>
Output: JSON array with top video results
"""

import sys
import json
import os
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError


def search_youtube_api(api_key: str, query: str, max_results: int = 5) -> dict:
    """Search YouTube using official API and return top results."""

    try:
        # Build the YouTube API client
        youtube = build('youtube', 'v3', developerKey=api_key)

        # Search for videos
        search_response = youtube.search().list(
            q=query,
            part='id,snippet',
            maxResults=max_results,
            type='video',
            order='relevance'
        ).execute()

        results = []

        # Get video IDs to fetch additional details
        video_ids = [item['id']['videoId'] for item in search_response.get('items', [])]

        if not video_ids:
            return {
                "status": "success",
                "results": [],
                "query": query,
            }

        # Fetch video details (duration, views, etc.)
        videos_response = youtube.videos().list(
            part='contentDetails,statistics',
            id=','.join(video_ids)
        ).execute()

        # Create a lookup dict for video details
        video_details = {item['id']: item for item in videos_response.get('items', [])}

        # Process search results
        for item in search_response.get('items', []):
            try:
                video_id = item['id']['videoId']
                snippet = item['snippet']
                details = video_details.get(video_id, {})

                # Parse duration from ISO 8601 format (PT1H2M10S -> seconds)
                duration_str = details.get('contentDetails', {}).get('duration', 'PT0S')
                duration = parse_duration(duration_str)

                # Get view count
                views = int(details.get('statistics', {}).get('viewCount', 0))

                # Get best thumbnail
                thumbnails = snippet.get('thumbnails', {})
                thumbnail_url = (
                    thumbnails.get('high', {}).get('url') or
                    thumbnails.get('medium', {}).get('url') or
                    thumbnails.get('default', {}).get('url', '')
                )

                results.append({
                    "video_id": video_id,
                    "title": snippet.get('title', ''),
                    "url": f"https://www.youtube.com/watch?v={video_id}",
                    "thumbnail_url": thumbnail_url,
                    "duration": duration,
                    "author": snippet.get('channelTitle', ''),
                    "views": views,
                })
            except Exception as e:
                print(f"Warning: Failed to process video: {e}", file=sys.stderr)
                continue

        return {
            "status": "success",
            "results": results,
            "query": query,
        }

    except HttpError as e:
        error_msg = str(e)
        error_details = None

        try:
            import json as json_lib
            error_details = json_lib.loads(e.content.decode('utf-8'))
        except:
            pass

        if e.resp.status == 403:
            error_msg = "YouTube API quota exceeded or invalid API key"
        elif e.resp.status == 400:
            error_msg = "Invalid search query"

        # Include detailed error for debugging
        if error_details:
            error_msg = f"{error_msg}: {error_details.get('error', {}).get('message', str(e))}"

        return {
            "status": "error",
            "message": error_msg,
            "query": query,
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e),
            "query": query,
        }


def parse_duration(duration_str: str) -> int:
    """Convert ISO 8601 duration (PT1H2M10S) to seconds."""
    import re

    # Remove PT prefix
    duration_str = duration_str.replace('PT', '')

    # Extract hours, minutes, seconds
    hours = 0
    minutes = 0
    seconds = 0

    # Match hours
    h_match = re.search(r'(\d+)H', duration_str)
    if h_match:
        hours = int(h_match.group(1))

    # Match minutes
    m_match = re.search(r'(\d+)M', duration_str)
    if m_match:
        minutes = int(m_match.group(1))

    # Match seconds
    s_match = re.search(r'(\d+)S', duration_str)
    if s_match:
        seconds = int(s_match.group(1))

    return hours * 3600 + minutes * 60 + seconds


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

        # Read API key and query from stdin
        input_data = sys.stdin.read().strip()

        if not input_data:
            print(json.dumps({"status": "error", "message": "No input provided"}, ensure_ascii=False))
            sys.exit(1)

        # Parse input (format: API_KEY\nQUERY)
        lines = input_data.split('\n', 1)
        if len(lines) != 2:
            print(json.dumps({"status": "error", "message": "Invalid input format"}, ensure_ascii=False))
            sys.exit(1)

        api_key = lines[0].strip()
        query = lines[1].strip()

        if not api_key:
            print(json.dumps({"status": "error", "message": "YouTube API key not configured"}, ensure_ascii=False))
            sys.exit(1)

        if not query:
            print(json.dumps({"status": "error", "message": "No query provided"}, ensure_ascii=False))
            sys.exit(1)

        result = search_youtube_api(api_key, query)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
