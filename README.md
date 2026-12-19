# Mausam — Weather & air quality

*Mausam* (موسم) means weather in Urdu. Live weather, a 24-hour and 7-day forecast, and air quality for any city, with Pakistan's main cities one tap away.

**Live:** https://saheriqbaldev-prog.github.io/mausam-weather/

![Mausam](screenshot.png)

## Features

- City search with suggestions (arrow keys + Enter work), or "My location" using the browser's location
- Current temperature, feels-like, humidity, pressure, wind with direction, UV index, sunrise and sunset
- Air quality (US AQI) with its health category and PM2.5, which matters during the smog season
- Next 24 hours as a smooth temperature line with icons and rain chance
- 7-day forecast with temperature range bars for the week
- °C / °F switch. The last city and unit are remembered.
- The background changes with the weather and with day or night

## Tech

Plain HTML, CSS and JavaScript, using `fetch` and `async`/`await`. The weather icons are hand-drawn inline SVG. Data comes from the free [Open-Meteo](https://open-meteo.com/) forecast, geocoding and air-quality APIs, which need no API key.

Made by [Saher Iqbal](https://saheriqbaldev-prog.github.io/).
