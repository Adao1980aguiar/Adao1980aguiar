# OpenLayers Application (OLA)

A modern, interactive web mapping application built with OpenLayers 8.

## Features

- **Interactive Map** with smooth pan and zoom controls
- **Multiple Base Layers**: OpenStreetMap, Satellite, and Terrain views
- **Custom Controls**: Zoom in/out buttons and reset view
- **Location Information**: Real-time mouse position and zoom level display
- **Sample Markers**: Pre-loaded markers for major cities with hover effects
- **Click Interaction**: Click anywhere on the map to see coordinates
- **Keyboard Shortcuts**: 
  - `+` or `=`: Zoom in
  - `-`: Zoom out
  - `H`: Return to home view
- **Responsive Design**: Works on desktop and mobile devices

## Getting Started

### Prerequisites

- A modern web browser (Chrome, Firefox, Safari, Edge)
- (Optional) Node.js for running a local development server

### Installation

1. Clone or download this repository
2. No build process required - the app uses CDN-hosted OpenLayers

### Running the Application

You have several options to run the application:

#### Option 1: Direct File Access
Simply open `index.html` in your web browser.

#### Option 2: Python HTTP Server
```bash
python -m http.server 8000
```
Then navigate to `http://localhost:8000`

#### Option 3: Node.js HTTP Server
```bash
npm install
npm start
```
Then navigate to `http://localhost:8000`

#### Option 4: Live Development Server
```bash
npm install
npm run dev
```
This will open the app in your browser with live reload capabilities.

## Project Structure

```
/
├── index.html      # Main HTML file
├── styles.css      # Custom styles
├── app.js          # Application JavaScript
├── package.json    # Node.js dependencies (optional)
└── README.md       # This file
```

## Customization

### Adding New Markers

To add new markers to the map, edit the `app.js` file and add new entries to the marker creation section:

```javascript
createMarker([longitude, latitude], 'City Name')
```

### Changing Map Layers

You can add new map layers by creating new tile layers in `app.js`. The application supports any tile service that provides XYZ tiles.

### Styling

All styles are contained in `styles.css`. The color scheme uses a purple gradient theme that can be easily customized by changing the CSS variables.

## Technologies Used

- **OpenLayers 8.2.0**: Powerful open-source JavaScript library for displaying map data
- **HTML5/CSS3**: Modern web standards
- **Vanilla JavaScript**: No framework dependencies

## License

This project is licensed under the MIT License.

## Acknowledgments

- OpenLayers community for the excellent mapping library
- OpenStreetMap contributors for the base map data
- Esri for satellite and terrain imagery