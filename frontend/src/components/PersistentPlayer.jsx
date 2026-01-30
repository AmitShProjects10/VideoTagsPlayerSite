import { usePlayer } from '../contexts/PlayerContext';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

export default function PersistentPlayer() {
	const {
		currentVideo,
		isPlaying,
		setIsPlaying,
		playlist,
		currentTime: contextCurrentTime,
		setCurrentTime: setContextCurrentTime,
		playerMode,
		playNext,
		playPrevious,
		togglePlayPause,
		closePlayer,
		handleVideoEnd,
		setRepeat,
		setRandom,
		getRepeat,
		getRandom,
	} = usePlayer();

	const navigate = useNavigate();
	const localVideoRef = useRef(null);
	const lastVideoId = useRef(null);
	const prevContextTime = useRef(contextCurrentTime);
	const wasPlayingBeforeFullscreen = useRef(false);
	const isExitingFullscreen = useRef(false);

	const [duration, setDuration] = useState(0);
	const [volume, setVolume] = useState(() => {
		const saved = localStorage.getItem('playerVolume');
		return saved ? parseFloat(saved) : 1;
	});
	const [repeat, setRepeatLocal] = useState(() => getRepeat());
	const [random, setRandomLocal] = useState(() => getRandom());

	// Use local ref but also expose to context
	const activeVideoRef = localVideoRef;

	// Sync local state with context
	useEffect(() => {
		const interval = setInterval(() => {
			setRepeatLocal(getRepeat());
			setRandomLocal(getRandom());
		}, 500);
		return () => clearInterval(interval);
	}, [getRepeat, getRandom]);

	const isFullMode = playerMode === 'full';
	const storageUrl = currentVideo
		? `/storage/${currentVideo.storage_path}`
		: '';

	// Update duration from current video
	useEffect(() => {
		if (currentVideo && currentVideo.duration_seconds) {
			setDuration(currentVideo.duration_seconds);
		}
	}, [currentVideo]);

	// Load saved volume
	useEffect(() => {
		if (activeVideoRef.current) {
			const savedVolume = localStorage.getItem('playerVolume');
			if (savedVolume) {
				activeVideoRef.current.volume = parseFloat(savedVolume);
			}
		}
	}, [currentVideo]);

	// Track when video changes and autoplay
	useEffect(() => {
		if (!activeVideoRef.current || !currentVideo) return;

		const videoEl = activeVideoRef.current;
		const isNewVideo =
			currentVideo.id && lastVideoId.current !== currentVideo.id;

		if (isNewVideo) {
			console.log(
				'PersistentPlayer loading new video:',
				currentVideo.title,
			);
			lastVideoId.current = currentVideo.id;

			// Video element remounts with new key, wait for it to be ready
			const onCanPlayHandler = () => {
				if (isPlaying) {
					videoEl.play().catch((err) => {
						console.log('Autoplay blocked:', err);
					});
				}
				videoEl.removeEventListener('canplay', onCanPlayHandler);
			};
			videoEl.addEventListener('canplay', onCanPlayHandler);
		}
	}, [currentVideo?.id, isPlaying]);

	// React to play/pause state changes
	useEffect(() => {
		if (!activeVideoRef.current) return;

		const videoEl = activeVideoRef.current;

		if (isPlaying && videoEl.paused) {
			videoEl.play().catch((err) => {
				console.log('Play failed:', err);
				setIsPlaying(false);
			});
		} else if (!isPlaying && !videoEl.paused) {
			videoEl.pause();
		}
	}, [isPlaying, setIsPlaying]);

	// Sync video time when context resets it (for repeat functionality)
	useEffect(() => {
		if (!activeVideoRef.current) return;

		// If context time jumped backwards significantly (like reset to 0), sync it
		if (prevContextTime.current > 1 && contextCurrentTime === 0) {
			activeVideoRef.current.currentTime = 0;

			// If should be playing, start playback
			if (isPlaying && activeVideoRef.current.paused) {
				activeVideoRef.current.play().catch((err) => {
					console.log('Play after repeat failed:', err);
				});
			}
		}

		prevContextTime.current = contextCurrentTime;
	}, [contextCurrentTime, isPlaying]);

	// Handle fullscreen changes - resume playback if it was playing
	useEffect(() => {
		if (!activeVideoRef.current) return;

		const videoEl = activeVideoRef.current;

		const handleFullscreenChange = () => {
			const isFullscreen =
				document.fullscreenElement ||
				document.webkitFullscreenElement ||
				document.mozFullScreenElement;

			if (isFullscreen) {
				// Entering fullscreen - remember play state
				wasPlayingBeforeFullscreen.current = !videoEl.paused;
				isExitingFullscreen.current = false;
			} else {
				// Exiting fullscreen - resume if was playing
				if (wasPlayingBeforeFullscreen.current) {
					console.log('Exited fullscreen, resuming playback');
					isExitingFullscreen.current = true;

					// Set state first to prevent pause handler from interfering
					setIsPlaying(true);

					// Small delay to ensure fullscreen exit is complete
					setTimeout(() => {
						if (videoEl.paused) {
							videoEl.play().catch((err) => {
								console.log('Failed to resume after fullscreen exit:', err);
							});
						}
						// Clear flag after resume attempt
						setTimeout(() => {
							isExitingFullscreen.current = false;
						}, 200);
					}, 100);
				}
			}
		};

		// Listen for fullscreen change events (various browser prefixes)
		document.addEventListener('fullscreenchange', handleFullscreenChange);
		document.addEventListener(
			'webkitfullscreenchange',
			handleFullscreenChange,
		);
		document.addEventListener(
			'mozfullscreenchange',
			handleFullscreenChange,
		);
		document.addEventListener('MSFullscreenChange', handleFullscreenChange);

		return () => {
			document.removeEventListener(
				'fullscreenchange',
				handleFullscreenChange,
			);
			document.removeEventListener(
				'webkitfullscreenchange',
				handleFullscreenChange,
			);
			document.removeEventListener(
				'mozfullscreenchange',
				handleFullscreenChange,
			);
			document.removeEventListener(
				'MSFullscreenChange',
				handleFullscreenChange,
			);
		};
	}, [setIsPlaying]);

	// Update context time as video plays
	function handleTimeUpdate() {
		if (activeVideoRef.current) {
			setContextCurrentTime(activeVideoRef.current.currentTime);
		}
	}

	// Handle video end
	function onVideoEnd() {
		handleVideoEnd();
	}

	// Handle when video can play
	function handleCanPlay() {
		if (!activeVideoRef.current) return;

		const videoEl = activeVideoRef.current;

		// Load saved volume
		const savedVolume = localStorage.getItem('playerVolume');
		if (savedVolume) {
			videoEl.volume = parseFloat(savedVolume);
		}

		// Sync to context time if available
		if (
			contextCurrentTime > 0 &&
			Math.abs(videoEl.currentTime - contextCurrentTime) > 1
		) {
			videoEl.currentTime = contextCurrentTime;
		}

		// Sync play state when video is ready
		if (isPlaying && videoEl.paused) {
			videoEl.play().catch((err) => {
				if (err.name === 'NotAllowedError') {
					console.log('Autoplay blocked');
					setIsPlaying(false);
				}
			});
		}
	}

	// Format time helper
	function formatTime(seconds) {
		if (!seconds || isNaN(seconds)) return '0:00';
		const mins = Math.floor(seconds / 60);
		const secs = Math.floor(seconds % 60);
		return `${mins}:${secs.toString().padStart(2, '0')}`;
	}

	// Handle volume change
	function handleVolumeChange(e) {
		const newVolume = parseFloat(e.target.value);
		setVolume(newVolume);
		localStorage.setItem('playerVolume', newVolume.toString());
		if (activeVideoRef.current) {
			activeVideoRef.current.volume = newVolume;
		}
	}

	// Toggle repeat
	function toggleRepeatLocal() {
		const newRepeat = !repeat;
		setRepeatLocal(newRepeat);
		setRepeat(newRepeat);
	}

	// Toggle random
	function toggleRandomLocal() {
		const newRandom = !random;
		setRandomLocal(newRandom);
		setRandom(newRandom);
	}

	// Navigate to full screen
	function goToFullScreen() {
		if (currentVideo) {
			navigate(
				`/watch/${currentVideo.id}${playlist ? `?playlist=${playlist.id}` : ''}`,
			);
		}
	}

	// Check if navigation is possible
	const hasPlaylist =
		playlist && playlist.videos && playlist.videos.length > 0;
	const canNavigate = hasPlaylist;

	// Don't render if no video
	if (!currentVideo) return null;

	return (
		<>
			{/* Single video element - NEVER unmounted, only styling changes */}
			<div
				className={
					isFullMode ? 'container mx-auto px-4 max-w-5xl mt-8' : ''
				}
			>
				<video
					key={currentVideo.id}
					ref={localVideoRef}
					className={isFullMode ? 'w-full rounded-lg bg-black' : ''}
					style={
						isFullMode
							? {
									aspectRatio: '16/9',
									maxHeight: '70vh',
								}
							: {
									// Mini mode: hidden off-screen (audio only)
									position: 'fixed',
									left: '-9999px',
									top: '-9999px',
									width: '1px',
									height: '1px',
									opacity: 0,
									pointerEvents: 'none',
								}
					}
					controls={isFullMode}
					preload="auto"
					playsInline
					webkit-playsinline="true"
					x5-playsinline="true"
					poster={isFullMode ? currentVideo.thumbnail_url : undefined}
					controlsList={isFullMode ? 'nodownload' : undefined}
					onTimeUpdate={handleTimeUpdate}
					onEnded={onVideoEnd}
					onCanPlay={handleCanPlay}
					onPlay={() => setIsPlaying(true)}
					onPause={() => {
						// Don't update state if we're exiting fullscreen
						if (!isExitingFullscreen.current) {
							setIsPlaying(false);
						}
					}}
					onError={(e) => {
						console.error('Video error:', e);
					}}
				>
					<source
						src={storageUrl}
						type="video/mp4"
					/>
				</video>
			</div>

			{/* Mini player bar - only visible in mini mode */}
			{!isFullMode && (
				<div className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 z-50">
					{/* Progress Bar */}
					<div className="absolute top-0 left-0 right-0 w-full h-1 bg-gray-700">
						<div
							className="h-full bg-blue-600"
							style={{
								width: `${duration > 0 ? (contextCurrentTime / duration) * 100 : 0}%`,
							}}
						/>
					</div>

					{/* Main player bar */}
					<div className="flex items-center gap-3 md:gap-4 p-3 md:p-4 pt-4 md:pt-5">
						{/* Thumbnail */}
						<div
							className="w-16 sm:w-20 md:w-24 lg:w-28 aspect-video bg-gray-700 rounded overflow-hidden cursor-pointer hover:opacity-80 transition-opacity shrink-0"
							onClick={goToFullScreen}
							title="Open full screen"
						>
							<img
								src={currentVideo.thumbnail_url}
								alt={currentVideo.title}
								className="w-full h-full object-cover"
							/>
						</div>

						{/* Video Info */}
						<div className="flex-1 min-w-0 overflow-hidden">
							<h3
								className="font-medium text-sm md:text-base truncate cursor-pointer hover:text-blue-400 transition-colors"
								onClick={goToFullScreen}
								title={currentVideo.title}
							>
								{currentVideo.title}
							</h3>
							<div className="flex items-center gap-1 md:gap-2 text-xs md:text-sm text-gray-400 mt-1">
								<span className="text-xs sm:text-sm">
									{formatTime(contextCurrentTime)} /{' '}
									{formatTime(duration)}
								</span>
								{playlist && (
									<span className="hidden md:inline text-sm truncate">
										• {playlist.name} (
										{playlist.currentIndex + 1}/
										{playlist.videos.length})
									</span>
								)}
							</div>
						</div>

						{/* Playback Controls */}
						<div className="flex items-center gap-1.5 md:gap-2">
							{/* Random - hidden on mobile */}
							<button
								onClick={toggleRandomLocal}
								className={`hidden md:block px-2 py-1 rounded text-base ${
									random
										? 'bg-blue-600 text-white'
										: 'hover:bg-gray-700 text-gray-400'
								}`}
								title={random ? 'Random: On' : 'Random: Off'}
							>
								🔀
							</button>

							{/* Previous */}
							<button
								onClick={playPrevious}
								disabled={!canNavigate}
								className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg md:text-xl"
								title="Previous"
							>
								⏮
							</button>

							{/* Play/Pause */}
							<button
								onClick={togglePlayPause}
								className="px-4 md:px-5 py-2 md:py-2.5 bg-blue-600 hover:bg-blue-700 rounded font-medium text-lg md:text-xl"
							>
								{isPlaying ? '⏸' : '▶'}
							</button>

							{/* Next */}
							<button
								onClick={playNext}
								disabled={!canNavigate}
								className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed text-lg md:text-xl"
								title="Next"
							>
								⏭
							</button>

							{/* Repeat - hidden on mobile */}
							<button
								onClick={toggleRepeatLocal}
								className={`hidden md:block px-2 py-1 rounded text-base ${
									repeat
										? 'bg-blue-600 text-white'
										: 'hover:bg-gray-700 text-gray-400'
								}`}
								title={repeat ? 'Repeat: On' : 'Repeat: Off'}
							>
								🔁
							</button>

							{/* Volume - hidden on mobile */}
							<div className="hidden lg:flex items-center gap-2 ml-2">
								<span className="text-sm">🔊</span>
								<input
									type="range"
									min="0"
									max="1"
									step="0.1"
									value={volume}
									onChange={handleVolumeChange}
									className="w-20 h-2 bg-gray-700 rounded appearance-none cursor-pointer"
								/>
							</div>

							{/* Full Screen */}
							<button
								onClick={goToFullScreen}
								className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded text-lg md:text-xl"
								title="Full Screen"
							>
								⛶
							</button>

							{/* Close */}
							<button
								onClick={closePlayer}
								className="px-3 md:px-3 py-2 md:py-2 hover:bg-gray-700 rounded text-red-400 text-lg md:text-xl"
								title="Close"
							>
								✕
							</button>
						</div>
					</div>
				</div>
			)}
		</>
	);
}
