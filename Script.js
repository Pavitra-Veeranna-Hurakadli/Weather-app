
// This app uses the free Open-Meteo APIs client-side (no API key required)
const API_KEY = 'YOUR_API_KEY_HERE';
const USE_FREE_API = true; 

const elements = {
  input: document.getElementById('city-input'),
  btn: document.getElementById('search-btn'),
  unitToggle: document.getElementById('unit-toggle'),
  result: document.getElementById('weather-result'),
  loc: document.getElementById('loc'),
  icon: document.getElementById('weather-icon'),
  temp: document.getElementById('temp'),
  desc: document.getElementById('desc'),
  meta: document.getElementById('meta'),
  timestamp: document.getElementById('timestamp'),
  message: document.getElementById('message'),
  recentSearches: document.getElementById('recent-searches'),
  recentList: document.getElementById('recent-list'),
  
};


let currentUnit = localStorage.getItem('unit') || 'metric'; // metric or imperial
let currentData = null;

function getUnitSymbol() {
  return currentUnit === 'metric' ? '°C' : '°F';
}

function toggleUnit() {
  currentUnit = currentUnit === 'metric' ? 'imperial' : 'metric';
  localStorage.setItem('unit', currentUnit);
  elements.unitToggle.textContent = getUnitSymbol();
  if (currentData) {
    renderWeather(currentData);
  }
}

function saveSearch(city) {
  let searches = JSON.parse(localStorage.getItem('searches') || '[]');
  searches = searches.filter(s => s.toLowerCase() !== city.toLowerCase());
  searches.unshift(city);
  searches = searches.slice(0, 5);
  localStorage.setItem('searches', JSON.stringify(searches));
  renderRecentSearches();
}

function renderRecentSearches() {
  const searches = JSON.parse(localStorage.getItem('searches') || '[]');
  if (searches.length === 0) {
    elements.recentSearches.classList.add('hidden');
    return;
  }
  elements.recentList.innerHTML = '';
  searches.forEach(city => {
    const btn = document.createElement('button');
    btn.className = 'recent-btn';
    btn.textContent = city;
    btn.onclick = () => getWeather(city);
    elements.recentList.appendChild(btn);
  });
  elements.recentSearches.classList.remove('hidden');
}

function showMessage(msg, isError = true) {
  elements.message.textContent = msg;
  elements.message.style.color = isError ? '#b91c1c' : '#055160';
}

function clearMessage() {
  elements.message.textContent = '';
}

async function getWeather(city) {
  clearMessage();
  if (!city) {
    showMessage('Please enter a city name.');
    return;
  }

  elements.result.classList.add('hidden');
  showMessage('Loading...', false);

  try {
    let data;

   
    if (USE_FREE_API) {
      
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
      if (!geoRes.ok) throw new Error('Geocoding failed');
      const geoData = await geoRes.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error('City not found');
      }

      const location = geoData.results[0];
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&temperature_unit=${currentUnit === 'metric' ? 'celsius' : 'fahrenheit'}`
      );
      if (!weatherRes.ok) throw new Error('Weather API failed');
      const weatherData = await weatherRes.json();

      
      const current = weatherData.current;
      const weatherCode = current.weather_code;
      const description = getWeatherDescription(weatherCode);
      
      data = {
        name: location.name,
        sys: { country: location.country_code },
        main: {
          temp: current.temperature_2m,
          feels_like: current.temperature_2m, 
          humidity: current.relative_humidity_2m
        },
        weather: [{
          description: description,
          icon: getWeatherIcon(weatherCode)
        }],
        wind: { speed: current.wind_speed_10m }
      };
    } else if (API_KEY !== 'YOUR_API_KEY_HERE') {
      
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) {
        if (res.status === 404) throw new Error('City not found');
        throw new Error(`OpenWeather API error: ${res.status}`);
      }
      data = await res.json();
    } else {
      showMessage('Using free Open-Meteo API. No key required!', false);
      return;
    }

    currentData = data;
    renderWeather(data);
    saveSearch(city);
    elements.input.value = '';
    clearMessage();
  } catch (err) {
    showMessage(err.message || 'Failed to load weather');
  }
}

function renderWeather(data) {
  if (!data || !data.main) {
    showMessage('Invalid response from API');
    return;
  }

  const name = `${data.name}${data.sys && data.sys.country ? ', ' + data.sys.country : ''}`;
  const tempRaw = data.main.temp;
  const tempRounded = Math.round(tempRaw);
  const unitSym = getUnitSymbol();
  const desc = data.weather && data.weather[0] ? data.weather[0].description : '';
  const iconCode = data.weather && data.weather[0] ? data.weather[0].icon : '01d';
  const feels = data.main.feels_like ? Math.round(data.main.feels_like) : null;
  const humidity = data.main.humidity;
  const wind = data.wind ? Math.round(data.wind.speed) : null;

  const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  
  elements.loc.textContent = name;
  elements.icon.src = iconUrl;
  elements.icon.alt = desc;
  elements.temp.textContent = `${tempRounded}${unitSym}`;
  elements.desc.textContent = desc[0] ? desc[0].toUpperCase() + desc.slice(1) : desc;
  
  let metaText = `Feels: ${feels !== null ? feels + unitSym : 'N/A'} • Humidity: ${humidity}%`;
  if (wind !== null) {
    metaText += ` • Wind: ${wind} ${currentUnit === 'metric' ? 'm/s' : 'mph'}`;
  }
  elements.meta.textContent = metaText;
  
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  elements.timestamp.textContent = `Updated: ${timeStr}`;
  
  elements.result.classList.remove('hidden');
}


function getWeatherDescription(code) {
  const descriptions = {
    0: 'clear sky',
    1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast',
    45: 'foggy', 48: 'depositing rime fog',
    51: 'light drizzle', 53: 'moderate drizzle', 55: 'dense drizzle',
    61: 'slight rain', 63: 'moderate rain', 65: 'heavy rain',
    71: 'slight snow', 73: 'moderate snow', 75: 'heavy snow',
    80: 'slight rain showers', 81: 'moderate rain showers', 82: 'violent rain showers',
    85: 'slight snow showers', 86: 'heavy snow showers',
    95: 'thunderstorm', 96: 'thunderstorm with slight hail', 99: 'thunderstorm with heavy hail'
  };
  return descriptions[code] || 'unknown';
}


function getWeatherIcon(code) {
  if (code === 0) return '01d';
  if (code === 1 || code === 2) return '02d';
  if (code === 3) return '04d';
  if (code === 45 || code === 48) return '50d';
  if (code >= 51 && code <= 55) return '09d';
  if (code >= 61 && code <= 65) return '10d';
  if (code >= 71 && code <= 75) return '13d';
  if (code >= 80 && code <= 82) return '10d';
  if (code >= 85 && code <= 86) return '13d';
  if (code >= 95 && code <= 99) return '11d';
  return '01d';
}


elements.btn.addEventListener('click', () => getWeather(elements.input.value.trim()));
elements.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') getWeather(elements.input.value.trim());
});
elements.unitToggle.addEventListener('click', toggleUnit);


elements.unitToggle.textContent = getUnitSymbol();
renderRecentSearches();




