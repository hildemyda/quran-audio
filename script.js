document.addEventListener('DOMContentLoaded', () => {
    // === Referensi Elemen DOM ===
    const audioPlayer = document.getElementById('audio-player');
    const playPauseBtn = document.getElementById('play-pause-btn');
    const playPauseIcon = document.getElementById('play-pause-icon'); 
    const nextBtn = document.getElementById('next-btn');
    const prevBtn = document.getElementById('prev-btn');
    const repeatBtn = document.getElementById('repeat-btn'); 
    const progressBar = document.getElementById('progress-bar'); 
    const currentTimeEl = document.getElementById('current-time');
    const durationEl = document.getElementById('duration');
    const surahTitleEl = document.getElementById('surah-title');
    const reciterNameEl = document.getElementById('reciter-name');
    const playlistEl = document.getElementById('playlist');
    const loadingText = document.getElementById('loading-text');
    const searchInput = document.getElementById('search-input');
    const toggleAyatBtn = document.getElementById('toggle-ayat-btn');
    const ayatModal = document.getElementById('ayat-modal');
    const closeAyatBtn = document.getElementById('close-ayat-btn');
    const ayatTitle = document.getElementById('ayat-title');
    const ayatContent = document.getElementById('ayat-content');
    const ayatLoading = document.getElementById('ayat-loading');
    const loadingModal = document.getElementById('loading-modal');

    // === DOM MODAL ANTREAN ===
    const queueModal = document.getElementById('queue-modal');
    const closeQueueBtn = document.getElementById('close-queue-btn');
    const toggleQueueBtn = document.getElementById('toggle-queue-btn');
    const queueContent = document.getElementById('queue-content');
    const clearQueueBtn = document.getElementById('clear-queue-btn');

    // === DOM CONTEXT MENU ===
    const playlistContextMenu = document.getElementById('playlist-context-menu');
    const menuAddToQueueBtn = document.getElementById('menu-add-to-queue');

    // === DOM PLAYBAR HIDE/SHOW ===
    const playerBar = document.getElementById('player-bar');
    const mainContent = document.getElementById('main-content');
    const hidePlaybarBtn = document.getElementById('hide-playbar-btn');
    const showPlaybarBtn = document.getElementById('show-playbar-btn');

    // === State Aplikasi ===
    let surahList = []; 
    let customQueue = []; 
    let currentSurahIndex = 0;
    let currentQueueIndex = -1; 
    let currentMenuSurahIndex = -1;
    let isPlaying = false;
    let isSeeking = false;
    let repeatMode = 'none';
    const reciterId = 7; 
    const translationId = 134; 

    // === Fungsi Modal Loading ===
    function showLoading() { loadingModal.classList.add('modal-visible'); }
    function hideLoading() { loadingModal.classList.remove('modal-visible'); }
    
    // === Fungsi Fetch Data ===
    async function fetchSurahs() {
        loadingText.textContent = 'Memuat daftar surah...';
        try {
            const response = await fetch('https://api.quran.com/api/v4/chapters?language=id');
            if (!response.ok) throw new Error('Gagal mengambil data surah');
            
            const data = await response.json();
            surahList = data.chapters;
            
            renderPlaylist(surahList);
            loadSurah(0, false); 
            
        } catch (error) {
            console.error('Error fetching surahs:', error);
            loadingText.textContent = 'Gagal memuat surah. Silakan segarkan halaman.';
        }
    }

    // === Fungsi Render UI ===

    function renderPlaylist(list) {
        playlistEl.innerHTML = ''; 
        
        if (list.length === 0) {
            playlistEl.innerHTML = '<p class="text-neutral-400">Surah tidak ditemukan.</p>';
            return;
        }

        list.forEach((surah) => {
            const originalIndex = surahList.findIndex(s => s.id === surah.id);

            const surahItem = document.createElement('div');
            surahItem.className = 'playlist-item flex items-center bg-neutral-700 hover:bg-neutral-600 cursor-pointer rounded-lg p-2 md:p-3 transition-colors relative';
            surahItem.dataset.index = originalIndex; 
            
            surahItem.innerHTML = `
                <div class="w-10 h-10 md:w-12 md:h-12 bg-neutral-600 rounded-md overflow-hidden flex-shrink-0 mr-2 md:mr-4 relative flex items-center justify-center surah-number-box">
                    <span class="text-white font-bold text-base md:text-lg surah-number">${surah.id}</span>
                </div>
                <div class="flex-grow overflow-hidden">
                    <p class="font-bold text-white font-medium truncate text-base md:text-xl">${surah.name_simple}</p> 
                    <p class="text-neutral-400 text-xs md:text-sm truncate">${surah.translated_name.name}</p> 
                </div>
                
                <div class="flex items-center ml-2 md:ml-4 flex-shrink-0">
                    <div class="flex flex-row items-center gap-1.5 text-neutral-500">
                        <span class="font-arabic text-base md:text-xl">${surah.revelation_place === 'makkah' ? 'مكية' : 'مدنية'}</span>
                        <span class="font-sans text-xs md:text-sm surah-verse-count">${surah.verses_count}</span>
                    </div>
                    
                    <button class="playlist-menu-toggle-btn" data-index="${originalIndex}" title="Opsi lainnya">
                        <i class="fas fa-ellipsis-v"></i>
                    </button>
                </div>
            `;
            
            surahItem.addEventListener('click', () => {
                currentQueueIndex = -1; 
                loadSurah(originalIndex, true); 
            });

            const menuToggleBtn = surahItem.querySelector('.playlist-menu-toggle-btn');
            menuToggleBtn.addEventListener('click', (event) => {
                event.stopPropagation(); 
                currentMenuSurahIndex = parseInt(event.currentTarget.dataset.index);
                
                const clickY = event.pageY;
                const clickX = event.pageX;
                
                playlistContextMenu.style.left = `${clickX - 190}px`; 
                playlistContextMenu.style.top = `${clickY - 50}px`; 
                playlistContextMenu.classList.remove('hidden');
            });
            
            playlistEl.appendChild(surahItem);
        });
        
        updatePlaylistHighlight();
    }

    async function loadSurah(index, play = false) {
        if (index < 0 || index >= surahList.length) return;

        currentSurahIndex = index;
        const surah = surahList[index];

        surahTitleEl.textContent = surah.name_simple; 
        reciterNameEl.textContent = surah.translated_name.name; 
        updatePlaylistHighlight();

        if (ayatModal.classList.contains('modal-visible')) { 
            fetchAndRenderAyats();
        }
        
        if (queueModal.classList.contains('modal-visible')) {
            renderQueue();
        }

        showLoading(); 
        try {
            const response = await fetch(`https://api.quran.com/api/v4/chapter_recitations/${reciterId}/${surah.id}`);
            if (!response.ok) throw new Error('Gagal mengambil file audio');

            const data = await response.json();
            const audioUrl = data.audio_file.audio_url;

            audioPlayer.src = audioUrl;
            if (play) {
                playAudio(); 
            } else {
                hideLoading();
            }

        } catch (error) {
            console.error('Error loading audio:', error);
            surahTitleEl.textContent = 'Gagal memuat audio';
            reciterNameEl.textContent = 'Audio tidak tersedia'; 
            hideLoading();
        }
    }
    
    function updatePlaylistHighlight() {
        const items = playlistEl.querySelectorAll('.playlist-item');
        items.forEach((item) => {
            if (parseInt(item.dataset.index) === currentSurahIndex) {
                item.classList.add('active-surah');
                item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } else {
                item.classList.remove('active-surah');
            }
        });
    }

    // === Fungsi Kontrol Audio ===

    function playAudio() {
        audioPlayer.play().then(() => {
            isPlaying = true;
            playPauseIcon.className = 'fas fa-pause';
            updatePlaylistHighlight(); 
            hideLoading(); 
        }).catch(e => {
            console.error("Gagal memulai audio:", e);
            hideLoading();
        });
    }

    function pauseAudio() {
        audioPlayer.pause();
        isPlaying = false;
        playPauseIcon.className = 'fas fa-play';
        updatePlaylistHighlight();
    }

    function togglePlayPause() {
        if (audioPlayer.paused) {
            playAudio();
        } else {
            pauseAudio();
        }
    }

    function toggleRepeatMode() {
        if (repeatMode === 'none') {
            repeatMode = 'one';
            repeatBtn.classList.remove('text-neutral-400');
            repeatBtn.classList.add('text-green-500'); 
        } else {
            repeatMode = 'none';
            repeatBtn.classList.remove('text-green-500');
            repeatBtn.classList.add('text-neutral-400');
        }
    }

    function nextSurah() {
        if (customQueue.length > 0) {
            if (currentQueueIndex === -1) {
                currentQueueIndex = 0;
            } else {
                currentQueueIndex++;
            }
            if (currentQueueIndex >= customQueue.length) {
                currentQueueIndex = 0;
            }
            const nextSurahIndex = customQueue[currentQueueIndex];
            loadSurah(nextSurahIndex, true);
        } else {
            currentQueueIndex = -1; 
            let newIndex = (currentSurahIndex + 1) % surahList.length;
            loadSurah(newIndex, true); 
        }
    }

    function prevSurah() {
        if (customQueue.length > 0) {
            if (currentQueueIndex === -1) {
                currentQueueIndex = customQueue.length - 1;
            } else {
                currentQueueIndex--;
            }
            if (currentQueueIndex < 0) {
                currentQueueIndex = customQueue.length - 1;
            }
            const prevSurahIndex = customQueue[currentQueueIndex];
            loadSurah(prevSurahIndex, true);
        } else {
            currentQueueIndex = -1; 
            let newIndex = (currentSurahIndex - 1 + surahList.length) % surahList.length;
            loadSurah(newIndex, true); 
        }
    }
    
    function formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        
        const totalSeconds = Math.floor(seconds);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;

        const secsStr = secs < 10 ? `0${secs}` : secs;
        
        if (hours > 0) {
            const minutesStr = minutes < 10 ? `0${minutes}` : minutes;
            return `${hours}:${minutesStr}:${secsStr}`;
        } else {
            return `${minutes}:${secsStr}`;
        }
    }

    // === Fungsi Fitur (Ayat & Pencarian) ===

    function handleSearch() {
        const searchTerm = searchInput.value.toLowerCase().trim();
        const filteredList = surahList.filter(surah => 
            surah.translated_name.name.toLowerCase().includes(searchTerm) ||
            surah.name_arabic.includes(searchTerm) ||
            surah.id.toString() === searchTerm
        );
        renderPlaylist(filteredList);
    }

    async function fetchAndRenderAyats() {
        const surah = surahList[currentSurahIndex];
        if (!surah) return;

        ayatTitle.textContent = `   ${surah.name_simple}`;
        ayatLoading.classList.remove('hidden');
        ayatContent.innerHTML = ''; 

        try {
            const [uthmaniRes, indoRes] = await Promise.all([
                fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${surah.id}`),
                fetch(`https://api.quran.com/api/v4/quran/translations/${translationId}?chapter_number=${surah.id}`)
            ]);

            if (!uthmaniRes.ok || !indoRes.ok) {
                throw new Error('Gagal mengambil data ayat');
            }

            const uthmaniData = await uthmaniRes.json();
            const indoData = await indoRes.json();

            const verses = uthmaniData.verses;
            const translations = indoData.translations;

            let html = '';
            verses.forEach((verse, index) => {
                const translation = translations[index] ? translations[index].text : 'Terjemahan tidak ditemukan.';
                const cleanTranslation = translation.replace(/<[^>]*>?/gm, '');

                if (index > 0) {
                    html += `<hr class="border-neutral-700 my-6">`;
                }

                html += `
                    <div>
                        <p class="font-arabic text-3xl text-right text-green-300 mb-3 leading-relaxed">${verse.text_uthmani}</p>
                        <p class="text-md text-neutral-300">${verse.verse_key}: ${cleanTranslation}</p>
                    </div>
                `;
            });

            ayatContent.innerHTML = html;

        } catch (error) {
            console.error('Error fetching ayats:', error);
            ayatContent.innerHTML = '<p class="text-red-400">Gagal memuat ayat. Silakan coba lagi.</p>';
        } finally {
            ayatLoading.classList.add('hidden');
        }
    }

    function showAyatModal() {
        ayatModal.classList.add('modal-visible');
        fetchAndRenderAyats();
    }

    function hideAyatModal() {
        ayatModal.classList.remove('modal-visible');
    }

    // === FUNGSI MODAL ANTREAN ===

    function addToQueue(surahIndex) {
        if (!customQueue.includes(surahIndex)) {
            customQueue.push(surahIndex);
            if (queueModal.classList.contains('modal-visible')) {
                renderQueue();
            }
        }
    }

    function removeFromQueue(queueIndex) {
        if (queueIndex >= 0 && queueIndex < customQueue.length) {
            if (queueIndex === currentQueueIndex) {
                currentQueueIndex = -1; 
            } else if (queueIndex < currentQueueIndex) {
                currentQueueIndex--;
            }
            customQueue.splice(queueIndex, 1);
            renderQueue();
        }
    }
    
    function clearQueue() {
        customQueue = [];
        currentQueueIndex = -1; 
        renderQueue();
    }

    function renderQueue() {
        queueContent.innerHTML = ''; 

        if (customQueue.length === 0) {
            queueContent.innerHTML = '<p class="text-neutral-500 text-center p-4">Antrean kosong. Tambahkan surah dari daftar utama.</p>';
            return;
        }

        customQueue.forEach((surahIndex, indexInQueue) => {
            const surah = surahList[surahIndex];
            if (!surah) return; 
            
            const isActive = (indexInQueue === currentQueueIndex);

            const queueItem = document.createElement('div');
            queueItem.className = `flex items-center bg-neutral-800 hover:bg-neutral-700 cursor-pointer rounded-lg p-3 transition-colors mb-2 ${isActive ? 'bg-green-900/60' : ''}`;
            queueItem.dataset.index = surahIndex;
            queueItem.dataset.queueIndex = indexInQueue;

            queueItem.innerHTML = `
                <span class="text-neutral-400 w-6 mr-3 text-right ${isActive ? 'text-green-400 font-bold' : ''}">${indexInQueue + 1}.</span> 
                <div class="flex-grow overflow-hidden">
                    <p class="font-bold ${isActive ? 'text-green-400' : 'text-white'} font-medium truncate">${surah.name_simple}</p>
                    <p class="text-neutral-400 text-sm truncate">${surah.translated_name.name}</p>
                </div>
                <button class="remove-from-queue-btn" data-queue-index="${indexInQueue}" title="Hapus dari antrean">
                    <i class="fas fa-times"></i>
                </button>
            `;
            
            queueItem.addEventListener('click', () => {
                currentQueueIndex = indexInQueue; 
                const surahToPlay = customQueue[currentQueueIndex]; 
                loadSurah(surahToPlay, true); 
                
                hideQueueModal(); 
            });

            const removeBtn = queueItem.querySelector('.remove-from-queue-btn');
            removeBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                const qIndex = parseInt(event.currentTarget.dataset.queueIndex);
                removeFromQueue(qIndex);
            });
            
            queueContent.appendChild(queueItem);
        });
    }

    function showQueueModal() {
        renderQueue();
        queueModal.classList.add('modal-visible');
    }

    function hideQueueModal() {
        queueModal.classList.remove('modal-visible');
    }


    // === Event Listeners ===

    playPauseBtn.addEventListener('click', togglePlayPause);
    nextBtn.addEventListener('click', nextSurah);
    prevBtn.addEventListener('click', prevSurah);
    repeatBtn.addEventListener('click', toggleRepeatMode);

    audioPlayer.addEventListener('timeupdate', () => {
        if (isSeeking) return;
        const { currentTime, duration } = audioPlayer;
        if (duration) {
            const progressPercent = (currentTime / duration) * 100;
            progressBar.value = progressPercent;
            currentTimeEl.textContent = formatTime(currentTime);
        }
    });

    audioPlayer.addEventListener('canplay', () => {
         if (isPlaying) {
             hideLoading();
         }
    });

    audioPlayer.addEventListener('loadedmetadata', () => {
        durationEl.textContent = formatTime(audioPlayer.duration);
        if (!isPlaying) {
            hideLoading();
        }
    });

    audioPlayer.addEventListener('ended', () => {
        if (repeatMode === 'one') {
            audioPlayer.currentTime = 0;
            playAudio();
        } else {
            nextSurah(); 
        }
    });

    progressBar.addEventListener('input', () => {
        isSeeking = true;
        const seekTime = (progressBar.value / 100) * audioPlayer.duration;
        if (!isNaN(seekTime)) {
            currentTimeEl.textContent = formatTime(seekTime);
        }
    });
    progressBar.addEventListener('change', () => {
        if (isNaN(audioPlayer.duration)) return;
        const seekTime = (progressBar.value / 100) * audioPlayer.duration;
        audioPlayer.currentTime = seekTime;
        isSeeking = false;
    });
    
    searchInput.addEventListener('input', handleSearch);
    
    toggleAyatBtn.addEventListener('click', showAyatModal);
    closeAyatBtn.addEventListener('click', hideAyatModal);
    ayatModal.addEventListener('click', (e) => {
        if (e.target === ayatModal) {
            hideAyatModal();
        }
    });

    toggleQueueBtn.addEventListener('click', showQueueModal); 
    closeQueueBtn.addEventListener('click', hideQueueModal);
    clearQueueBtn.addEventListener('click', clearQueue);
    queueModal.addEventListener('click', (e) => {
        if (e.target === queueModal) {
            hideQueueModal();
        }
    });

    menuAddToQueueBtn.addEventListener('click', () => {
        if (currentMenuSurahIndex !== -1) {
            addToQueue(currentMenuSurahIndex);
            currentMenuSurahIndex = -1; 
        }
        playlistContextMenu.classList.add('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!playlistContextMenu.classList.contains('hidden')) {
            if (!e.target.closest('.playlist-menu-toggle-btn') && !e.target.closest('#playlist-context-menu')) {
                playlistContextMenu.classList.add('hidden');
            }
        }
    });

    hidePlaybarBtn.addEventListener('click', () => {
        playerBar.classList.add('playbar-hidden');
        mainContent.classList.remove('pb-32'); 
        mainContent.classList.add('pb-4');     
        showPlaybarBtn.classList.remove('hidden'); 
    });

    showPlaybarBtn.addEventListener('click', () => {
        playerBar.classList.remove('playbar-hidden');
        mainContent.classList.add('pb-32');     
        mainContent.classList.remove('pb-4');
        showPlaybarBtn.classList.add('hidden');   
    });


    fetchSurahs();
});