// Initialize the map when the page loads
document.addEventListener('DOMContentLoaded', function() {
    
    // Define map layers
    const osmLayer = new ol.layer.Tile({
        source: new ol.source.OSM(),
        visible: true
    });
    
    const satelliteLayer = new ol.layer.Tile({
        source: new ol.source.XYZ({
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            attributions: 'Tiles © Esri'
        }),
        visible: false
    });
    
    const terrainLayer = new ol.layer.Tile({
        source: new ol.source.XYZ({
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
            attributions: 'Tiles © Esri'
        }),
        visible: false
    });
    
    // Create the map
    const map = new ol.Map({
        target: 'map',
        layers: [osmLayer, satelliteLayer, terrainLayer],
        view: new ol.View({
            center: ol.proj.fromLonLat([0, 0]),
            zoom: 2,
            maxZoom: 20,
            minZoom: 2
        }),
        controls: ol.control.defaults({
            attribution: true,
            zoom: false
        }).extend([
            new ol.control.ScaleLine()
        ])
    });
    
    // Store layers for easy access
    const layers = {
        'osm': osmLayer,
        'satellite': satelliteLayer,
        'terrain': terrainLayer
    };
    
    // Get initial view for reset functionality
    const initialCenter = map.getView().getCenter();
    const initialZoom = map.getView().getZoom();
    
    // Zoom controls
    document.getElementById('zoom-in').addEventListener('click', function() {
        const view = map.getView();
        const currentZoom = view.getZoom();
        view.animate({
            zoom: currentZoom + 1,
            duration: 250
        });
    });
    
    document.getElementById('zoom-out').addEventListener('click', function() {
        const view = map.getView();
        const currentZoom = view.getZoom();
        view.animate({
            zoom: currentZoom - 1,
            duration: 250
        });
    });
    
    document.getElementById('reset-view').addEventListener('click', function() {
        const view = map.getView();
        view.animate({
            center: initialCenter,
            zoom: initialZoom,
            duration: 500
        });
    });
    
    // Layer switcher
    document.getElementById('layer-switcher').addEventListener('change', function(e) {
        const selectedLayer = e.target.value;
        
        // Hide all layers
        Object.values(layers).forEach(layer => layer.setVisible(false));
        
        // Show selected layer
        if (layers[selectedLayer]) {
            layers[selectedLayer].setVisible(true);
        }
    });
    
    // Mouse position display
    const mousePositionControl = new ol.control.MousePosition({
        coordinateFormat: function(coordinate) {
            const lonLat = ol.proj.toLonLat(coordinate);
            return `Lon: ${lonLat[0].toFixed(4)}°, Lat: ${lonLat[1].toFixed(4)}°`;
        },
        projection: 'EPSG:4326',
        target: document.getElementById('mouse-position')
    });
    map.addControl(mousePositionControl);
    
    // Update zoom level display
    function updateZoomLevel() {
        const zoom = map.getView().getZoom();
        document.getElementById('zoom-level').textContent = `Zoom Level: ${zoom.toFixed(1)}`;
    }
    
    map.getView().on('change:resolution', updateZoomLevel);
    updateZoomLevel();
    
    // Add click interaction to show coordinates
    map.on('click', function(evt) {
        const coordinate = ol.proj.toLonLat(evt.coordinate);
        
        // Create popup or alert with coordinates
        const popup = new ol.Overlay({
            element: createPopupElement(coordinate),
            positioning: 'bottom-center',
            stopEvent: false,
            offset: [0, -10]
        });
        
        map.addOverlay(popup);
        popup.setPosition(evt.coordinate);
        
        // Remove popup after 3 seconds
        setTimeout(() => {
            map.removeOverlay(popup);
        }, 3000);
    });
    
    // Create popup element
    function createPopupElement(coordinate) {
        const element = document.createElement('div');
        element.style.cssText = `
            background: white;
            padding: 10px 15px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
            font-size: 14px;
            white-space: nowrap;
        `;
        element.innerHTML = `
            <strong>Clicked Location</strong><br>
            Lon: ${coordinate[0].toFixed(4)}°<br>
            Lat: ${coordinate[1].toFixed(4)}°
        `;
        return element;
    }
    
    // Add some sample markers
    const markerLayer = new ol.layer.Vector({
        source: new ol.source.Vector({
            features: [
                createMarker([-74.006, 40.7128], 'New York'),
                createMarker([2.3522, 48.8566], 'Paris'),
                createMarker([139.6503, 35.6762], 'Tokyo'),
                createMarker([-0.1276, 51.5074], 'London'),
                createMarker([151.2093, -33.8688], 'Sydney')
            ]
        }),
        style: function(feature) {
            return new ol.style.Style({
                image: new ol.style.Circle({
                    radius: 8,
                    fill: new ol.style.Fill({
                        color: '#667eea'
                    }),
                    stroke: new ol.style.Stroke({
                        color: 'white',
                        width: 2
                    })
                }),
                text: new ol.style.Text({
                    text: feature.get('name'),
                    offsetY: -20,
                    fill: new ol.style.Fill({
                        color: '#333'
                    }),
                    stroke: new ol.style.Stroke({
                        color: 'white',
                        width: 3
                    }),
                    font: '14px sans-serif'
                })
            });
        }
    });
    
    map.addLayer(markerLayer);
    
    // Helper function to create markers
    function createMarker(coords, name) {
        const feature = new ol.Feature({
            geometry: new ol.geom.Point(ol.proj.fromLonLat(coords)),
            name: name
        });
        return feature;
    }
    
    // Add hover interaction for markers
    const hoverInteraction = new ol.interaction.Select({
        condition: ol.events.condition.pointerMove,
        layers: [markerLayer],
        style: function(feature) {
            return new ol.style.Style({
                image: new ol.style.Circle({
                    radius: 10,
                    fill: new ol.style.Fill({
                        color: '#764ba2'
                    }),
                    stroke: new ol.style.Stroke({
                        color: 'white',
                        width: 3
                    })
                }),
                text: new ol.style.Text({
                    text: feature.get('name'),
                    offsetY: -22,
                    fill: new ol.style.Fill({
                        color: '#333'
                    }),
                    stroke: new ol.style.Stroke({
                        color: 'white',
                        width: 4
                    }),
                    font: 'bold 16px sans-serif'
                })
            });
        }
    });
    
    map.addInteraction(hoverInteraction);
    
    // Add keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        const view = map.getView();
        const currentZoom = view.getZoom();
        
        switch(e.key) {
            case '+':
            case '=':
                view.animate({ zoom: currentZoom + 1, duration: 250 });
                break;
            case '-':
            case '_':
                view.animate({ zoom: currentZoom - 1, duration: 250 });
                break;
            case 'h':
            case 'H':
                view.animate({ center: initialCenter, zoom: initialZoom, duration: 500 });
                break;
        }
    });
});