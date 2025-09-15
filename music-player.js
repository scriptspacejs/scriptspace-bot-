const fs = require('fs');
const path = require('path');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

class LocalMusicPlayer {
  constructor() {
    this.playlist = [];
    this.currentIndex = 0;
    this.currentTrack = null;
    this.isPlaying = false;
    this.isPaused = false;
    this.volume = 50;
    this.loop = false;
    this.shuffle = false;
    this.voiceConnection = null;
    this.audioPlayer = null;
    this.customPlaylists = new Map();
    this.trackPageIndex = 0;
    this.tracksPerPage = 5;
    this.iconManager = null;
    this.customPlaylistsFile = './custom-playlists.json';

    // Initialize icon manager
    this.initializeIconManager();

    // Load custom playlists from file
    this.loadCustomPlaylistsFromFile();

    // Load playlist on initialization
    this.loadPlaylist();
  }

  initializeIconManager() {
    this.iconManager = new IconManager();
  }

  getIconManager() {
    if (!this.iconManager) {
      this.iconManager = new IconManager();
    }
    return this.iconManager;
  }

  loadPlaylist(searchTerm = null, category = 'all') {
    this.playlist = [];
    const musicPaths = ['./music', './songs', './audio'];
    const supportedFormats = ['.mp3', '.wav', '.ogg', '.m4a', '.flac'];

    for (const musicPath of musicPaths) {
      if (fs.existsSync(musicPath)) {
        const files = fs.readdirSync(musicPath);

        for (const file of files) {
          const ext = path.extname(file).toLowerCase();
          if (supportedFormats.includes(ext)) {
            const fullPath = path.join(musicPath, file);
            const stats = fs.statSync(fullPath);

            const track = {
              name: path.basename(file, ext),
              filename: file,
              path: fullPath,
              extension: ext.substring(1),
              size: stats.size,
              duration: this.formatDuration(stats.size)
            };

            // Apply search filter if provided
            if (!searchTerm || 
                track.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                track.filename.toLowerCase().includes(searchTerm.toLowerCase())) {

              // Apply category filter
              if (category === 'all' || this.matchesCategory(track, category)) {
                this.playlist.push(track);
              }
            }
          }
        }
      }
    }

    if (this.shuffle) {
      this.shufflePlaylist();
    }

    return this.playlist;
  }

  matchesCategory(track, category) {
    const name = track.name.toLowerCase();
    const filename = track.filename.toLowerCase();

    switch (category) {
      case 'tamil':
        return name.includes('tamil') || filename.includes('tamil');
      case 'english':
        return name.includes('english') || filename.includes('english');
      case 'rock':
        return name.includes('rock') || name.includes('pop') || filename.includes('rock');
      case 'movies':
        return name.includes('movie') || name.includes('film') || filename.includes('soundtrack');
      case 'favorites_ak':
        return /^[a-k]/i.test(name);
      case 'favorites_lz':
        return /^[l-z]/i.test(name);
      default:
        return true;
    }
  }

  formatDuration(fileSize) {
    const avgBitrate = 128000; // 128 kbps average
    const durationSeconds = Math.floor((fileSize * 8) / avgBitrate);
    const minutes = Math.floor(durationSeconds / 60);
    const seconds = durationSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  shufflePlaylist() {
    for (let i = this.playlist.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.playlist[i], this.playlist[j]] = [this.playlist[j], this.playlist[i]];
    }
  }

  play(index = 0) {
    if (this.playlist.length === 0) {
      return { success: false, message: 'No tracks in playlist' };
    }

    if (index < 0 || index >= this.playlist.length) {
      return { success: false, message: 'Invalid track index' };
    }

    this.currentIndex = index;
    this.currentTrack = this.playlist[index];
    this.isPlaying = true;
    this.isPaused = false;

    return { success: true, message: `Now playing: ${this.currentTrack.name}` };
  }

  nextTrack() {
    if (this.playlist.length === 0) {
      return { success: false, message: 'No tracks in playlist' };
    }

    if (this.currentIndex >= this.playlist.length - 1) {
      // At end of playlist - restart from beginning for continuous playback
      this.currentIndex = 0;
    } else {
      this.currentIndex++;
    }
    
    this.currentTrack = this.playlist[this.currentIndex];
    return { success: true, message: `Next track: ${this.currentTrack.name}` };
  }

  previous() {
    if (this.playlist.length === 0) {
      return { success: false, message: 'No tracks in playlist' };
    }

    this.currentIndex = this.currentIndex === 0 ? this.playlist.length - 1 : this.currentIndex - 1;
    this.currentTrack = this.playlist[this.currentIndex];
    return { success: true, message: `Previous track: ${this.currentTrack.name}` };
  }

  setVolume(level) {
    if (level < 0 || level > 100) {
      return { success: false, message: 'Volume must be between 0 and 100' };
    }
    this.volume = level;
    return { success: true, message: `Volume set to ${level}%` };
  }

  volumeUp() {
    const newVolume = Math.min(100, this.volume + 10);
    this.volume = newVolume;
    return { success: true, message: `Volume increased to ${newVolume}%` };
  }

  volumeDown() {
    const newVolume = Math.max(0, this.volume - 10);
    this.volume = newVolume;
    return { success: true, message: `Volume decreased to ${newVolume}%` };
  }

  toggleLoop() {
    this.loop = !this.loop;
    return { success: true, message: `Loop ${this.loop ? 'enabled' : 'disabled'}` };
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    if (this.shuffle) {
      this.shufflePlaylist();
    } else {
      this.loadPlaylist(); // Reload in original order
    }
    return { success: true, message: `Shuffle ${this.shuffle ? 'enabled' : 'disabled'}` };
  }

  getCurrentTrack() {
    return this.currentTrack;
  }

  getCurrentProgress() {
    if (!this.currentTrack) {
      return { current: '0:00', total: '0:00', percentage: '0' };
    }

    // This is a simplified progress - in a real implementation you'd track actual playback time
    return {
      current: '0:00', // Would be actual current time
      total: this.currentTrack.duration,
      percentage: '0' // Would be actual percentage
    };
  }

  getCurrentPlaylistType() {
    // Check if current playlist is a custom playlist
    for (const [name, tracks] of this.customPlaylists.entries()) {
      if (tracks.length === this.playlist.length && 
          tracks.every((track, index) => track.path === this.playlist[index]?.path)) {
        return name;
      }
    }
    return null; // Default library
  }

  setVoiceConnection(connection) {
    this.voiceConnection = connection;
  }

  setAudioPlayer(player) {
    this.audioPlayer = player;
  }

  getAudioPlayer() {
    return this.audioPlayer;
  }

  stop() {
    this.isPlaying = false;
    this.isPaused = false;
    this.currentTrack = null;
    return { success: true, message: 'Playback stopped' };
  }

  // Widget methods
  getNowPlayingWidget() {
    const iconManager = this.getIconManager();
    const currentIcons = iconManager.getCurrentIcons();

    const embed = new EmbedBuilder()
      .setColor(this.isPlaying ? 0x1DB954 : 0x636363)
      .setTitle('🎵 Now Playing')
      .setDescription(this.currentTrack ? 
        `**${this.currentTrack.name}**\n\n**Progress:** ${this.currentIndex + 1}/${this.playlist.length}` : 
        'No track selected')
      .addFields(
        { name: 'Volume', value: `${this.volume}%`, inline: true },
        { name: 'Loop', value: this.loop ? '✅' : '❌', inline: true },
        { name: 'Shuffle', value: this.shuffle ? '✅' : '❌', inline: true }
      );

    if (this.currentTrack) {
      embed.addFields(
        { name: 'Duration', value: this.currentTrack.duration, inline: true },
        { name: 'Format', value: this.currentTrack.extension.toUpperCase(), inline: true },
        { name: 'Size', value: `${(this.currentTrack.size / 1024 / 1024).toFixed(2)} MB`, inline: true }
      );
    }

    return embed;
  }

  getCompactWidgetWithTrackSelection() {
    const iconManager = this.getIconManager();
    const currentIcons = iconManager.getCurrentIcons();

    // Get current track info with proper fallback
    const currentTrackName = this.getCurrentTrack() ? this.getCurrentTrack().name : 'No track selected';
    const currentTrackPosition = this.getCurrentTrack() ? `${this.currentIndex + 1}/${this.playlist.length}` : '0/0';

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🎵 Compact Player with Track Selection')
      .setDescription(`**Now Playing:** ${currentTrackName}\n**Position:** ${currentTrackPosition}`)
      .addFields(
        { name: '🔊 Volume', value: `${this.volume}%`, inline: true },
        { name: '📊 Total Tracks', value: `${this.playlist.length}`, inline: true },
        { name: '🎮 Mode', value: `${this.shuffle ? '🔀 Shuffle' : '📋 Normal'}${this.loop ? ' • 🔁 Loop' : ''}`, inline: true }
      );

    // Control buttons with updated state
    const controlRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('music_previous')
          .setEmoji(currentIcons.previous)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_playpause')
          .setEmoji(this.isPaused ? currentIcons.play : currentIcons.pause)
          .setStyle(ButtonStyle.Primary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_next')
          .setEmoji(currentIcons.next)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_loop')
          .setEmoji(currentIcons.loop)
          .setStyle(this.loop ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_shuffle')
          .setEmoji(currentIcons.shuffle)
          .setStyle(this.shuffle ? ButtonStyle.Success : ButtonStyle.Secondary)
      );

    const components = [controlRow];

    // Track selection buttons with proper updates
    if (this.playlist.length > 0) {
      const trackRow = new ActionRowBuilder();
      const startIndex = this.trackPageIndex * this.tracksPerPage;
      const endIndex = Math.min(startIndex + this.tracksPerPage, this.playlist.length);

      for (let i = startIndex; i < endIndex; i++) {
        const track = this.playlist[i];
        let trackName = track.name;
        if (trackName.length > 12) {
          trackName = trackName.substring(0, 9) + '...';
        }

        // Add playing indicator for current track
        const isCurrentTrack = i === this.currentIndex;
        const buttonLabel = `${i + 1}. ${isCurrentTrack ? '🎵 ' : ''}${trackName}`;

        trackRow.addComponents(
          new ButtonBuilder()
            .setCustomId(`music_play_track_${i}`)
            .setLabel(buttonLabel)
            .setStyle(isCurrentTrack ? ButtonStyle.Success : ButtonStyle.Secondary)
        );
      }

      if (trackRow.components.length > 0) {
        components.push(trackRow);
      }

      // Navigation buttons for track pages
      if (this.playlist.length > this.tracksPerPage) {
        const navRow = new ActionRowBuilder()
          .addComponents(
            new ButtonBuilder()
              .setCustomId('music_track_page_prev')
              .setLabel('⬅️ Prev')
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(this.trackPageIndex === 0),
            new ButtonBuilder()
              .setCustomId('music_track_info')
              .setLabel(`Page ${this.trackPageIndex + 1}/${Math.ceil(this.playlist.length / this.tracksPerPage)}`)
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(true),
            new ButtonBuilder()
              .setCustomId('music_track_page_next')
              .setLabel('Next ➡️')
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(this.trackPageIndex >= Math.ceil(this.playlist.length / this.tracksPerPage) - 1),
            new ButtonBuilder()
              .setCustomId('music_track_random')
              .setLabel('🎲 Random')
              .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
              .setCustomId('music_refresh_widget')
              .setEmoji(currentIcons.refresh)
              .setStyle(ButtonStyle.Secondary)
          );
        components.push(navRow);
      }
    } else {
      // No tracks available - show help buttons
      const helpRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('music_start_playing')
            .setLabel('🎵 Load Music')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId('music_shuffle_all')
            .setLabel('🔀 Shuffle All')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('music_view_library_stats')
            .setLabel('📊 Library Stats')
            .setStyle(ButtonStyle.Secondary)
        );
      components.push(helpRow);
    }

    return { embeds: [embed], components };
  }

  getSuperMinimalPlaylistWidget() {
    const iconManager = this.getIconManager();
    const currentIcons = iconManager.getCurrentIcons();

    // Get current track with proper fallback and truncation for minimal display
    let currentTrackDisplay = 'No track';
    let positionDisplay = '0/0';
    
    if (this.currentTrack && this.playlist.length > 0) {
      let trackName = this.currentTrack.name;
      // Truncate long track names for minimal widget
      if (trackName.length > 35) {
        trackName = trackName.substring(0, 32) + '...';
      }
      currentTrackDisplay = trackName;
      positionDisplay = `${this.currentIndex + 1}/${this.playlist.length}`;
    }

    // Dynamic color based on playback state
    let embedColor = 0x636363; // Default gray
    if (this.isPlaying && !this.isPaused) {
      embedColor = 0x1DB954; // Green when playing
    } else if (this.isPaused) {
      embedColor = 0xFFAA00; // Orange when paused
    }

    const embed = new EmbedBuilder()
      .setColor(embedColor)
      .setDescription(`🎵 ${currentTrackDisplay} | 🔊 ${this.volume}%`)
      .setFooter({ text: `${positionDisplay}${this.loop ? ' • 🔁' : ''}${this.shuffle ? ' • 🔀' : ''}` });

    const controlRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('music_previous')
          .setEmoji(currentIcons.previous)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_playpause')
          .setEmoji(this.isPaused ? currentIcons.play : currentIcons.pause)
          .setStyle(ButtonStyle.Primary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_next')
          .setEmoji(currentIcons.next)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(this.playlist.length === 0),
        new ButtonBuilder()
          .setCustomId('music_shuffle')
          .setEmoji(currentIcons.shuffle)
          .setStyle(this.shuffle ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_loop')
          .setEmoji(currentIcons.loop)
          .setStyle(this.loop ? ButtonStyle.Success : ButtonStyle.Secondary)
      );

    const components = [controlRow];

    // Add track selection row for minimal widget if there are tracks
    if (this.playlist.length > 0) {
      const trackRow = new ActionRowBuilder();
      const startIndex = this.trackPageIndex * 3; // Show only 3 tracks in minimal mode
      const endIndex = Math.min(startIndex + 3, this.playlist.length);

      for (let i = startIndex; i < endIndex; i++) {
        const track = this.playlist[i];
        let trackName = track.name;
        if (trackName.length > 8) {
          trackName = trackName.substring(0, 5) + '...';
        }

        const isCurrentTrack = i === this.currentIndex;
        const buttonLabel = `${i + 1}.${isCurrentTrack ? '🎵' : ''}${trackName}`;

        trackRow.addComponents(
          new ButtonBuilder()
            .setCustomId(`music_play_track_${i}`)
            .setLabel(buttonLabel)
            .setStyle(isCurrentTrack ? ButtonStyle.Success : ButtonStyle.Secondary)
        );
      }

      // Add navigation buttons if needed
      if (this.playlist.length > 3) {
        trackRow.addComponents(
          new ButtonBuilder()
            .setCustomId('music_track_page_prev')
            .setEmoji('⬅️')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(this.trackPageIndex === 0),
          new ButtonBuilder()
            .setCustomId('music_track_page_next')
            .setEmoji('➡️')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(this.trackPageIndex >= Math.ceil(this.playlist.length / 3) - 1)
        );
      }

      if (trackRow.components.length > 0) {
        components.push(trackRow);
      }
    }

    return { embeds: [embed], components };
  }

  getCustomLocalNowPlayingWidget() {
    const iconManager = this.getIconManager();
    const currentIcons = iconManager.getCurrentIcons();

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🎵 Custom Local Music Player')
      .setDescription(this.getCurrentTrack() ? 
        `**${this.getCurrentTrack().name}**\n\nTrack ${this.currentIndex + 1} of ${this.playlist.length}` : 
        'No track selected')
      .addFields(
        { name: '🔊 Volume', value: `${this.volume}%`, inline: true },
        { name: '🔁 Loop', value: this.loop ? '✅ Enabled' : '❌ Disabled', inline: true },
        { name: '🔀 Shuffle', value: this.shuffle ? '✅ Enabled' : '❌ Disabled', inline: true }
      );

    if (this.currentTrack) {
      embed.addFields(
        { name: '⏱️ Duration', value: this.currentTrack.duration, inline: true },
        { name: '📄 Format', value: this.currentTrack.extension.toUpperCase(), inline: true },
        { name: '💾 Size', value: `${(this.currentTrack.size / 1024 / 1024).toFixed(2)} MB`, inline: true }
      );
    }

    const controlRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('music_previous')
          .setEmoji(currentIcons.previous)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_playpause')
          .setEmoji(this.isPaused ? currentIcons.play : currentIcons.pause)
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('music_next')
          .setEmoji(currentIcons.next)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_volume_down')
          .setEmoji(currentIcons.volumeDown)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_volume_up')
          .setEmoji(currentIcons.volumeUp)
          .setStyle(ButtonStyle.Secondary)
      );

    const modeRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('music_loop')
          .setEmoji(currentIcons.loop)
          .setStyle(this.loop ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_shuffle')
          .setEmoji(currentIcons.shuffle)
          .setStyle(this.shuffle ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_refresh_widget')
          .setEmoji(currentIcons.refresh)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_show_playlist')
          .setLabel('📝 Playlist')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_show_stats')
          .setLabel('📊 Stats')
          .setStyle(ButtonStyle.Secondary)
      );

    return { embeds: [embed], components: [controlRow, modeRow] };
  }

  getCustomPlaylistWidget() {
    const iconManager = this.getIconManager();
    const currentIcons = iconManager.getCurrentIcons();

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🎵 Custom Playlist Widget')
      .setDescription(this.getCurrentTrack() ? 
        `**${this.getCurrentTrack().name}**\n\nTrack ${this.currentIndex + 1} of ${this.playlist.length}` : 
        'No track selected')
      .addFields(
        { name: '🔊 Volume', value: `${this.volume}%`, inline: true },
        { name: '🔁 Loop', value: this.loop ? '✅ Enabled' : '❌ Disabled', inline: true },
        { name: '🔀 Shuffle', value: this.shuffle ? '✅ Enabled' : '❌ Disabled', inline: true }
      );

    const controlRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('music_previous')
          .setEmoji(currentIcons.previous)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_playpause')
          .setEmoji(this.isPaused ? currentIcons.play : currentIcons.pause)
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('music_next')
          .setEmoji(currentIcons.next)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_loop')
          .setEmoji(currentIcons.loop)
          .setStyle(this.loop ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('music_shuffle')
          .setEmoji(currentIcons.shuffle)
          .setStyle(this.shuffle ? ButtonStyle.Success : ButtonStyle.Secondary)
      );

    return { embeds: [embed], components: [controlRow] };
  }

  getPlaylistEmbed(page = 1) {
    const itemsPerPage = 10;
    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, this.playlist.length);
    const totalPages = Math.ceil(this.playlist.length / itemsPerPage);

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🎵 Music Playlist')
      .setDescription(`Showing tracks ${startIndex + 1}-${endIndex} of ${this.playlist.length}`)
      .addFields(
        { name: 'Total Tracks', value: this.playlist.length.toString(), inline: true },
        { name: 'Current Page', value: `${page}/${totalPages}`, inline: true },
        { name: 'Now Playing', value: this.currentTrack ? `${this.currentIndex + 1}. ${this.currentTrack.name}` : 'None', inline: true }
      );

    const trackList = this.playlist.slice(startIndex, endIndex)
      .map((track, index) => {
        const trackNumber = startIndex + index + 1;
        const isPlaying = this.currentTrack && track.name === this.currentTrack.name ? '🎵' : '';
        return `${trackNumber}. ${isPlaying} **${track.name}** (${track.duration})`;
      })
      .join('\n');

    if (trackList) {
      embed.addFields({ name: 'Tracks', value: trackList, inline: false });
    }

    embed.setFooter({ text: `Page ${page}/${totalPages} • Use /localplaylist [page] to navigate` });

    return embed;
  }

  getPlayerStats() {
    const totalSize = this.playlist.reduce((sum, track) => sum + track.size, 0);
    const avgSize = this.playlist.length > 0 ? totalSize / this.playlist.length : 0;

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('📊 Local Music Player Statistics')
      .addFields(
        { name: '🎵 Total Tracks', value: this.playlist.length.toString(), inline: true },
        { name: '💾 Total Size', value: `${(totalSize / 1024 / 1024 / 1024).toFixed(2)} GB`, inline: true },
        { name: '📊 Average Size', value: `${(avgSize / 1024 / 1024).toFixed(2)} MB`, inline: true },
        { name: '🎯 Current Track', value: this.currentTrack ? `${this.currentIndex + 1}. ${this.currentTrack.name}` : 'None', inline: false },
        { name: '🔊 Volume', value: `${this.volume}%`, inline: true },
        { name: '🔁 Loop Mode', value: this.loop ? 'Enabled' : 'Disabled', inline: true },
        { name: '🔀 Shuffle Mode', value: this.shuffle ? 'Enabled' : 'Disabled', inline: true },
        { name: '▶️ Status', value: this.isPlaying ? (this.isPaused ? 'Paused' : 'Playing') : 'Stopped', inline: true }
      );

    // Format breakdown
    const formatCounts = {};
    this.playlist.forEach(track => {
      const format = track.extension.toUpperCase();
      formatCounts[format] = (formatCounts[format] || 0) + 1;
    });

    const formatList = Object.entries(formatCounts)
      .map(([format, count]) => `${format}: ${count}`)
      .join(', ');

    if (formatList) {
      embed.addFields({ name: '📄 Format Breakdown', value: formatList, inline: false });
    }

    embed.setTimestamp();

    return embed;
  }

  // Load custom playlists from file
  loadCustomPlaylistsFromFile() {
    try {
      if (fs.existsSync(this.customPlaylistsFile)) {
        const data = fs.readFileSync(this.customPlaylistsFile, 'utf8');
        const playlistsData = JSON.parse(data);

        // Convert back to Map
        this.customPlaylists = new Map();
        for (const [name, tracks] of Object.entries(playlistsData)) {
          this.customPlaylists.set(name, tracks);
        }

        console.log(`📝 Loaded ${this.customPlaylists.size} custom playlists from file`);
      }
    } catch (error) {
      console.error('Error loading custom playlists:', error);
      this.customPlaylists = new Map();
    }
  }

  // Save custom playlists to file
  saveCustomPlaylistsToFile() {
    try {
      // Convert Map to object for JSON serialization
      const playlistsObject = Object.fromEntries(this.customPlaylists);
      fs.writeFileSync(this.customPlaylistsFile, JSON.stringify(playlistsObject, null, 2));
      console.log(`💾 Saved ${this.customPlaylists.size} custom playlists to file`);
    } catch (error) {
      console.error('Error saving custom playlists:', error);
    }
  }

  // Custom playlist methods
  addToCustomPlaylist(playlistName, searchTerm = null, trackIndex = null) {
    if (!this.customPlaylists.has(playlistName)) {
      this.customPlaylists.set(playlistName, []);
    }

    const playlist = this.customPlaylists.get(playlistName);
    let tracksAdded = 0;
    const addedTracks = [];

    if (trackIndex !== null) {
      // Add specific track by index
      if (trackIndex >= 0 && trackIndex < this.playlist.length) {
        const track = this.playlist[trackIndex];
        if (!playlist.some(t => t.path === track.path)) {
          playlist.push(track);
          addedTracks.push(track);
          tracksAdded = 1;
        }
      }
    } else if (searchTerm) {
      // Add tracks matching search term
      const matchingTracks = this.playlist.filter(track =>
        track.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        track.filename.toLowerCase().includes(searchTerm.toLowerCase())
      );

      for (const track of matchingTracks) {
        if (!playlist.some(t => t.path === track.path)) {
          playlist.push(track);
          addedTracks.push(track);
          tracksAdded++;
        }
      }
    } else if (this.currentTrack) {
      // Add currently playing track
      if (!playlist.some(t => t.path === this.currentTrack.path)) {
        playlist.push(this.currentTrack);
        addedTracks.push(this.currentTrack);
        tracksAdded = 1;
      }
    }

    if (tracksAdded > 0) {
      // Save to file after adding tracks
      this.saveCustomPlaylistsToFile();

      return {
        success: true,
        message: `Added ${tracksAdded} track(s) to playlist "${playlistName}"`,
        tracksAdded,
        totalInPlaylist: playlist.length,
        addedTracks
      };
    } else {
      return {
        success: false,
        message: 'No tracks were added (track not found or already in playlist)'
      };
    }
  }

  loadCustomPlaylistByName(playlistName) {
    if (this.customPlaylists.has(playlistName)) {
      this.playlist = [...this.customPlaylists.get(playlistName)];
      this.currentIndex = 0;
      this.currentTrack = this.playlist.length > 0 ? this.playlist[0] : null;
      return this.playlist;
    }
    return [];
  }

  getCustomPlaylistsList() {
    return Array.from(this.customPlaylists.entries()).map(([name, tracks]) => ({
      name,
      trackCount: tracks.length,
      createdAt: new Date().toISOString()
    }));
  }

  // Add multiple tracks to playlist
  addMultipleTracksToPlaylist(playlistName, trackIndices) {
    if (!this.customPlaylists.has(playlistName)) {
      this.customPlaylists.set(playlistName, []);
    }

    const playlist = this.customPlaylists.get(playlistName);
    let tracksAdded = 0;
    const addedTracks = [];

    for (const index of trackIndices) {
      if (index >= 0 && index < this.playlist.length) {
        const track = this.playlist[index];
        if (!playlist.some(t => t.path === track.path)) {
          playlist.push(track);
          addedTracks.push(track);
          tracksAdded++;
        }
      }
    }

    if (tracksAdded > 0) {
      this.saveCustomPlaylistsToFile();
      return {
        success: true,
        message: `Added ${tracksAdded} track(s) to playlist "${playlistName}"`,
        tracksAdded,
        totalInPlaylist: playlist.length,
        addedTracks
      };
    } else {
      return {
        success: false,
        message: 'No valid tracks were added to the playlist'
      };
    }
  }

  // Add all tracks to playlist
  addAllTracksToPlaylist(playlistName) {
    this.customPlaylists.set(playlistName, [...this.playlist]);
    this.saveCustomPlaylistsToFile();

    return {
      success: true,
      message: `Added all ${this.playlist.length} tracks to playlist "${playlistName}"`,
      tracksAdded: this.playlist.length,
      totalInPlaylist: this.playlist.length
    };
  }

  // Rename playlist
  renamePlaylist(oldName, newName) {
    if (!this.customPlaylists.has(oldName)) {
      return {
        success: false,
        message: `Playlist "${oldName}" not found`
      };
    }

    if (this.customPlaylists.has(newName)) {
      return {
        success: false,
        message: `Playlist "${newName}" already exists`
      };
    }

    const tracks = this.customPlaylists.get(oldName);
    this.customPlaylists.delete(oldName);
    this.customPlaylists.set(newName, tracks);
    this.saveCustomPlaylistsToFile();

    return {
      success: true,
      message: `Playlist renamed from "${oldName}" to "${newName}"`,
      oldName,
      newName,
      trackCount: tracks.length
    };
  }

  // Add current track to playlist
  addCurrentToPlaylist(playlistName) {
    if (!this.currentTrack) {
      return {
        success: false,
        message: 'No track is currently playing'
      };
    }

    return this.addToCustomPlaylist(playlistName);
  }

  // Fix and update playlist (remove missing files)
  fixAndUpdatePlaylist(playlistName) {
    if (!this.customPlaylists.has(playlistName)) {
      return {
        success: false,
        message: `Playlist "${playlistName}" not found`
      };
    }

    const playlist = this.customPlaylists.get(playlistName);
    const originalCount = playlist.length;

    // Filter out tracks with missing files
    const validTracks = playlist.filter(track => fs.existsSync(track.path));

    this.customPlaylists.set(playlistName, validTracks);
    this.saveCustomPlaylistsToFile();

    const removedCount = originalCount - validTracks.length;

    return {
      success: true,
      message: `Playlist "${playlistName}" updated successfully`,
      totalTracks: validTracks.length,
      fixedCount: validTracks.length,
      removedCount: removedCount
    };
  }

  // Track page navigation
  nextTrackPage() {
    const maxPage = Math.ceil(this.playlist.length / this.tracksPerPage) - 1;
    if (this.trackPageIndex < maxPage) {
      this.trackPageIndex++;
      return true;
    }
    return false;
  }

  previousTrackPage() {
    if (this.trackPageIndex > 0) {
      this.trackPageIndex--;
      return true;
    }
    return false;
  }

    // Enhanced search functionality
  searchTracks(searchQuery, searchType = 'keywords', limit = 10, addToPlaylist = false) {
    const searchTerm = searchQuery.toLowerCase();
    let searchResults = [];

    switch (searchType) {
      case 'name':
        searchResults = this.playlist.filter(track => track.name.toLowerCase().includes(searchTerm));
        break;
      case 'filename':
        searchResults = this.playlist.filter(track => track.filename.toLowerCase().includes(searchTerm));
        break;
      case 'keywords':
        searchResults = this.playlist.filter(track =>
          track.name.toLowerCase().includes(searchTerm) ||
          track.filename.toLowerCase().includes(searchTerm)
        );
        break;
      case 'extension':
        searchResults = this.playlist.filter(track => track.extension.toLowerCase() === searchTerm);
        break;
      default:
        searchResults = this.playlist.filter(track =>
          track.name.toLowerCase().includes(searchTerm) ||
          track.filename.toLowerCase().includes(searchTerm)
        );
        break;
    }

    // Limit results
    searchResults = searchResults.slice(0, limit);

    return searchResults;
  }

  searchTracksInPlaylist(playlist, searchQuery, searchType = 'keywords', limit = 10) {
    const searchTerm = searchQuery.toLowerCase();
    let searchResults = [];

    switch (searchType) {
      case 'name':
        searchResults = playlist.filter(track => track.name.toLowerCase().includes(searchTerm));
        break;
      case 'filename':
        searchResults = playlist.filter(track => track.filename.toLowerCase().includes(searchTerm));
        break;
      case 'keywords':
        searchResults = playlist.filter(track =>
          track.name.toLowerCase().includes(searchTerm) ||
          track.filename.toLowerCase().includes(searchTerm)
        );
        break;
      case 'extension':
        searchResults = playlist.filter(track => track.extension.toLowerCase() === searchTerm);
        break;
      default:
        searchResults = playlist.filter(track =>
          track.name.toLowerCase().includes(searchTerm) ||
          track.filename.toLowerCase().includes(searchTerm)
        );
        break;
    }

    // Limit results
    searchResults = searchResults.slice(0, limit);

    return searchResults;
  }

  getSearchResultsEmbed(results, searchQuery, searchType, addingToPlaylist = false, playlistName = null) {
    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🔍 Search Results')
      .setDescription(`Found ${results.length} tracks matching "${searchQuery}"`)
      .addFields(
        { name: 'Search Type', value: searchType, inline: true },
        { name: 'Total Tracks', value: this.playlist.length.toString(), inline: true }
      );

    if (playlistName) {
      embed.addFields({ name: 'Playlist', value: playlistName, inline: true });
    }

    const trackList = results
      .map((track, index) => `${index + 1}. **${track.name}** (${track.duration})`)
      .join('\n');

    if (trackList) {
      embed.addFields({ name: 'Tracks', value: trackList, inline: false });
    }

    if (addingToPlaylist) {
      embed.setFooter({ text: '➕ Tracks will be added to the playlist' });
    } else {
      embed.setFooter({ text: '🎵 Auto-playing the first result' });
    }

    return embed;
  }
}

// Icon Manager Class
class IconManager {
  constructor() {
    this.customIcons = {};
    this.defaultIcons = {
      play: '▶️',
      pause: '⏸️',
      next: '⏭️',
      previous: '⏮️',
      volumeUp: '🔊',
      volumeDown: '🔉',
      loop: '🔁',
      shuffle: '🔀',
      stop: '⏹️',
      refresh: '🔄'
    };
    this.currentIconsCache = null;
    this.loadCustomIcons();
  }

  loadCustomIcons() {
    try {
      const configPath = './assets/player-icons/icon-config.json';
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        this.customIcons = config.customIcons || {};
      }
    } catch (error) {
      console.error('Error loading custom icons:', error);
      this.customIcons = {};
    }
  }

  saveIconConfig() {
    try {
      const configPath = './assets/player-icons/icon-config.json';
      const configDir = path.dirname(configPath);

      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      const config = {
        customIcons: this.customIcons,
        lastUpdated: new Date().toISOString()
      };

      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    } catch (error) {
      console.error('Error saving icon config:', error);
    }
  }

  getCurrentIcons() {
    if (this.currentIconsCache) {
      return this.currentIconsCache;
    }

    const icons = { ...this.defaultIcons };

    // Override with custom icons where available
    Object.keys(this.defaultIcons).forEach(iconType => {
      if (this.customIcons[iconType] && fs.existsSync(this.customIcons[iconType])) {
        icons[iconType] = this.customIcons[iconType];
      }
    });

    this.currentIconsCache = icons;
    return icons;
  }

  async handleFileUpload(attachment, iconType, category = 'buttons') {
    try {
      // Validate file
      const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
      if (!validTypes.includes(attachment.contentType)) {
        return { success: false, message: 'Invalid file type. Use PNG, JPG, GIF, or WEBP.' };
      }

      if (attachment.size > 2 * 1024 * 1024) {
        return { success: false, message: 'File too large. Maximum 2MB allowed.' };
      }

      // Auto-apply icon immediately after upload
      const result = await this.uploadAndApplyIcon(attachment, iconType, category);

      if (result.success) {
        // Force refresh all widgets with new icon
        this.forceIconRefresh();
        return { 
          success: true, 
          message: `Icon uploaded and applied instantly!`,
          fileName: result.fileName,
          autoApplied: true
        };
      }

      return result;
    } catch (error) {
      console.error('Icon upload error:', error);
      return { success: false, message: 'Failed to upload icon.' };
    }
  }

  async uploadAndApplyIcon(attachment, iconType, category) {
    try {
      const fetch = (await import('node-fetch')).default;

      // Download file
      const response = await fetch(attachment.url);
      const buffer = await response.buffer();

      // Create filename
      const extension = attachment.name.split('.').pop();
      const fileName = `${iconType}_${Date.now()}.${extension}`;
      const categoryPath = path.join('./assets/player-icons', category);

      // Ensure directory exists
      if (!fs.existsSync(categoryPath)) {
        fs.mkdirSync(categoryPath, { recursive: true });
      }

      const filePath = path.join(categoryPath, fileName);

      // Save file
      fs.writeFileSync(filePath, buffer);

      // Immediately apply to custom icons
      this.customIcons[iconType] = filePath;
      this.saveIconConfig();

      return { 
        success: true, 
        fileName: fileName,
        filePath: filePath
      };
    } catch (error) {
      console.error('Upload and apply error:', error);
      return { success: false, message: 'Failed to upload and apply icon.' };
    }
  }

  removeCustomIcon(iconType) {
    if (this.customIcons[iconType]) {
      delete this.customIcons[iconType];
      this.saveIconConfig();
      this.forceIconRefresh();
      return { success: true, message: `Custom ${iconType} icon removed and reset to default.` };
    }
    return { success: false, message: `No custom ${iconType} icon found.` };
  }

  resetAllIcons() {
    this.customIcons = {};
    this.saveIconConfig();
    this.forceIconRefresh();
    return { success: true, message: 'All custom icons reset to defaults.' };
  }

  forceIconRefresh() {
    this.loadCustomIcons();
    this.currentIconsCache = null;
    return { success: true, message: 'Icons refreshed successfully.' };
  }

  forceRefresh() {
    this.forceIconRefresh();
    return {
      success: true,
      customIconCount: Object.keys(this.customIcons).length,
      totalFileCount: Object.keys(this.defaultIcons).length,
      newIconsFound: 0,
      removedIcons: 0
    };
  }

  getIconManagerEmbed() {
    const totalIcons = Object.keys(this.defaultIcons).length;
    const customIconCount = Object.keys(this.customIcons).length;

    return new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🎨 Icon Manager')
      .setDescription('Manage custom icons for the music player')
      .addFields(
        { name: '📊 Total Icon Types', value: totalIcons.toString(), inline: true },
        { name: '🎨 Custom Icons', value: customIconCount.toString(), inline: true },
        { name: '📂 Default Icons', value: (totalIcons - customIconCount).toString(), inline: true }
      )
      .setTimestamp();
  }

  getIconManagerButtons() {
    return [
      new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('icon_refresh_scan')
            .setLabel('🔄 Refresh')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId('icon_show_gallery')
            .setLabel('🖼️ Gallery')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('icon_reset_all')
            .setLabel('🗑️ Reset All')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId('icon_help')
            .setLabel('❓ Help')
            .setStyle(ButtonStyle.Secondary)
        )
    ];
  }

  getIconGallery(page = 1) {
    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setTitle('🖼️ Icon Gallery')
      .setDescription('Your custom icons')
      .addFields(
        { name: 'Custom Icons', value: Object.keys(this.customIcons).length.toString(), inline: true },
        { name: 'Page', value: page.toString(), inline: true }
      )
      .setTimestamp();

    return embed;
  }
}

module.exports = LocalMusicPlayer;