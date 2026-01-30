#!/usr/bin/env python3
"""
Fetch video info without downloading.
Usage: python info.py <youtube_url>
Output: JSON object with video metadata and available formats
"""

import sys
import json
import shutil
from pytubefix import YouTube


def has_ffmpeg():
    """Check if ffmpeg is available."""
    return shutil.which("ffmpeg") is not None


def get_video_info(url: str) -> dict:
    """Fetch video metadata and available formats."""

    yt = YouTube(url)

    # Get available video resolutions (adaptive - video only)
    video_streams = []
    seen_resolutions = set()
    for s in yt.streams.filter(adaptive=True, only_video=True, file_extension="mp4"):
        if s.resolution and s.resolution not in seen_resolutions:
            seen_resolutions.add(s.resolution)
            video_streams.append({
                "itag": s.itag,
                "resolution": s.resolution,
                "fps": s.fps,
                "filesize": s.filesize or 0,
            })

    # Sort by resolution (highest first)
    video_streams.sort(key=lambda x: int(x["resolution"][:-1]), reverse=True)

    # Get available audio streams
    audio_streams = []
    for s in yt.streams.filter(adaptive=True, only_audio=True):
        audio_streams.append({
            "itag": s.itag,
            "abr": s.abr,
            "filesize": s.filesize or 0,
        })

    # Sort by bitrate (highest first)
    audio_streams.sort(key=lambda x: int(x["abr"][:-4]) if x["abr"] else 0, reverse=True)

    # Get progressive streams (video+audio combined, lower quality)
    progressive_streams = []
    for s in yt.streams.filter(progressive=True):
        if s.resolution:
            progressive_streams.append({
                "itag": s.itag,
                "resolution": s.resolution,
                "filesize": s.filesize or 0,
            })

    progressive_streams.sort(key=lambda x: int(x["resolution"][:-1]), reverse=True)

    result = {
        "title": yt.title,
        "duration": yt.length,
        "thumbnail_url": yt.thumbnail_url,
        "author": yt.author,
        "ffmpeg_available": has_ffmpeg(),
        "formats": {
            "video": video_streams,  # HD options (need ffmpeg to merge with audio)
            "audio": audio_streams,  # Audio only (for mp3)
            "progressive": progressive_streams,  # Video+audio combined (no ffmpeg needed)
        },
        "status": "success",
    }

    return result


def main():
    if len(sys.argv) != 2:
        print(json.dumps({"status": "error", "message": "Invalid arguments"}))
        sys.exit(1)

    url = sys.argv[1]

    try:
        result = get_video_info(url)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
