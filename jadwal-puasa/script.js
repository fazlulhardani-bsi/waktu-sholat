let userLocation = { lat: -6.2088, lon: 106.8456, city: 'Jakarta' }; // Default Jakarta
let prayerTimes = {};
let notifiedPrayers = new Set(); // Untuk tracking waktu sholat yang sudah dinotifikasi
let adhanAudio = null;

// Fungsi untuk mendapatkan lokasi pengguna
async function getUserLocation() {
    const locationEl = document.getElementById('location');
    
    if (navigator.geolocation) {
        locationEl.textContent = 'Mendeteksi lokasi...';
        
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                userLocation.lat = position.coords.latitude;
                userLocation.lon = position.coords.longitude;
                
                // Dapatkan nama kota dari koordinat
                await getCityName(userLocation.lat, userLocation.lon);
                await getPrayerTimes();
            },
            (error) => {
                console.error('Error getting location:', error);
                locationEl.textContent = `📍 ${userLocation.city} (Default)`;
                getPrayerTimes();
            }
        );
    } else {
        locationEl.textContent = `📍 ${userLocation.city} (Default)`;
        getPrayerTimes();
    }
}

// Fungsi untuk mendapatkan nama kota dari koordinat
async function getCityName(lat, lon) {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
        const data = await response.json();
        
        userLocation.city = data.address.city || data.address.town || data.address.village || data.address.county || 'Lokasi Anda';
        document.getElementById('location').textContent = `📍 ${userLocation.city}`;
    } catch (error) {
        console.error('Error getting city name:', error);
        document.getElementById('location').textContent = `📍 Lat: ${lat.toFixed(2)}, Lon: ${lon.toFixed(2)}`;
    }
}

// Fungsi untuk mendapatkan jadwal sholat
async function getPrayerTimes() {
    const today = new Date();
    const timestamp = Math.floor(today.getTime() / 1000);
    
    try {
        const response = await fetch(
            `https://api.aladhan.com/v1/timings/${timestamp}?latitude=${userLocation.lat}&longitude=${userLocation.lon}&method=2`
        );
        const data = await response.json();
        
        if (data.code === 200) {
            prayerTimes = data.data.timings;
            displayPrayerTimes();
            updateIftarTime();
        }
    } catch (error) {
        console.error('Error fetching prayer times:', error);
        document.getElementById('prayerList').innerHTML = '<p style="text-align: center; color: #999;">Gagal memuat jadwal</p>';
    }
}

// Fungsi untuk menampilkan jadwal sholat
function displayPrayerTimes() {
    const prayers = [
        { name: 'Imsak', time: prayerTimes.Imsak },
        { name: 'Subuh', time: prayerTimes.Fajr },
        { name: 'Terbit', time: prayerTimes.Sunrise },
        { name: 'Dzuhur', time: prayerTimes.Dhuhr },
        { name: 'Ashar', time: prayerTimes.Asr },
        { name: 'Maghrib', time: prayerTimes.Maghrib },
        { name: 'Isya', time: prayerTimes.Isha }
    ];
    
    const prayerListEl = document.getElementById('prayerList');
    prayerListEl.innerHTML = prayers.map(prayer => `
        <div class="prayer-item">
            <span class="prayer-name">${prayer.name}</span>
            <span class="prayer-time">${prayer.time}</span>
        </div>
    `).join('');
}

// Fungsi untuk update waktu berbuka (Maghrib)
function updateIftarTime() {
    const iftarTimeEl = document.getElementById('iftarTime');
    if (prayerTimes.Maghrib) {
        iftarTimeEl.textContent = prayerTimes.Maghrib;
    }
}

// Fungsi untuk memutar adzan
function playAdhan(prayerName) {
    // Buat audio element untuk adzan
    if (!adhanAudio) {
        adhanAudio = new Audio('https://www.islamcan.com/audio/adhan/adhan-makkah.mp3');
    }
    
    // Tampilkan notifikasi browser
    if (Notification.permission === 'granted') {
        new Notification('Waktu Sholat', {
            body: `Waktu ${prayerName} telah tiba`,
            icon: '🕌'
        });
    }
    
    // Putar suara adzan
    adhanAudio.play().catch(err => {
        console.log('Error playing adhan:', err);
    });
    
    // Tampilkan alert
    alert(`🕌 Waktu ${prayerName} telah tiba!`);
}

// Fungsi untuk cek waktu sholat
function checkPrayerTime() {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5); // Format HH:MM
    
    const prayersToCheck = [
        { name: 'Subuh', time: prayerTimes.Fajr },
        { name: 'Dzuhur', time: prayerTimes.Dhuhr },
        { name: 'Ashar', time: prayerTimes.Asr },
        { name: 'Maghrib', time: prayerTimes.Maghrib },
        { name: 'Isya', time: prayerTimes.Isha }
    ];
    
    prayersToCheck.forEach(prayer => {
        if (prayer.time && prayer.time.slice(0, 5) === currentTime) {
            const notificationKey = `${prayer.name}-${currentTime}`;
            
            if (!notifiedPrayers.has(notificationKey)) {
                playAdhan(prayer.name);
                notifiedPrayers.add(notificationKey);
                
                // Hapus notifikasi setelah 2 menit untuk mencegah duplikasi
                setTimeout(() => {
                    notifiedPrayers.delete(notificationKey);
                }, 120000);
            }
        }
    });
}

// Fungsi untuk update waktu sekarang dan countdown
function updateTime() {
    const now = new Date();
    
    // Update waktu sekarang
    const currentTimeEl = document.getElementById('currentTime');
    currentTimeEl.textContent = now.toLocaleTimeString('id-ID');
    
    // Cek waktu sholat
    checkPrayerTime();
    
    // Update countdown ke waktu berbuka
    if (prayerTimes.Maghrib) {
        const [hours, minutes] = prayerTimes.Maghrib.split(':');
        const iftarTime = new Date();
        iftarTime.setHours(parseInt(hours), parseInt(minutes), 0);
        
        // Jika waktu berbuka sudah lewat, set untuk besok
        if (now > iftarTime) {
            iftarTime.setDate(iftarTime.getDate() + 1);
        }
        
        const diff = iftarTime - now;
        const hoursLeft = Math.floor(diff / (1000 * 60 * 60));
        const minutesLeft = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secondsLeft = Math.floor((diff % (1000 * 60)) / 1000);
        
        const countdownEl = document.getElementById('countdown');
        
        if (diff > 0) {
            countdownEl.textContent = `${String(hoursLeft).padStart(2, '0')}:${String(minutesLeft).padStart(2, '0')}:${String(secondsLeft).padStart(2, '0')}`;
        } else {
            countdownEl.textContent = 'Selamat Berbuka! 🎉';
        }
    }
}

// Fungsi untuk meminta izin notifikasi
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// Event listener untuk tombol refresh lokasi
document.getElementById('refreshLocation').addEventListener('click', getUserLocation);

// Inisialisasi aplikasi
requestNotificationPermission();
getUserLocation();
setInterval(updateTime, 1000);
updateTime();
