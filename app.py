import os
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
import requests
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache variables
cached_releases = None
cache_timestamp = 0
CACHE_DURATION = 300 # 5 minutes

def parse_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        response = requests.get(url, timeout=10)
        xml_data = response.content
    except Exception as e:
        print(f"Error fetching release notes: {e}")
        # If fetch fails, try to return empty list or read cached
        return []

    try:
        # Atom Namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_data)
        
        releases = []
        
        for entry in root.findall('atom:entry', ns):
            title_el = entry.find('atom:title', ns)
            date_str = title_el.text if title_el is not None else "Unknown Date"
            
            link_el = entry.find('atom:link[@rel="alternate"]', ns)
            if link_el is None:
                link_el = entry.find('atom:link', ns)
            link = link_el.attrib.get('href', '') if link_el is not None else ''
            
            content_el = entry.find('atom:content', ns)
            if content_el is None or content_el.text is None:
                continue
                
            html_content = content_el.text
            soup = BeautifulSoup(html_content, 'html.parser')
            
            # Split items by <h3> tags
            current_type = "Feature"  # Default type
            current_elements = []
            item_index = 0
            
            def save_current_item(type_str, elements, idx):
                if not elements:
                    return
                # Create sub-soup to build clean HTML
                item_soup = BeautifulSoup("", 'html.parser')
                for el in elements:
                    item_soup.append(el)
                
                content_html = str(item_soup).strip()
                content_text = item_soup.get_text(separator=' ').strip()
                content_text = ' '.join(content_text.split())  # Clean spacing
                
                # Normalize types to match expected CSS badges
                norm_type = type_str.strip().capitalize()
                
                # Check for standard ones, keep custom if any
                # The feed typically uses: Feature, Announcement, Breaking, Change, Issue
                releases.append({
                    "id": f"{date_str.replace(' ', '_').replace(',', '')}_{idx}",
                    "date": date_str,
                    "type": norm_type,
                    "content_html": content_html,
                    "content_text": content_text,
                    "link": link
                })

            for child in soup.contents:
                if child.name == 'h3':
                    save_current_item(current_type, current_elements, item_index)
                    item_index += 1
                    current_elements = []
                    current_type = child.get_text().strip()
                elif child.name is not None:
                    current_elements.append(child)
                elif str(child).strip():
                    current_elements.append(child)
                    
            # Save final item for the entry
            save_current_item(current_type, current_elements, item_index)
            
        return releases
    except Exception as e:
        print(f"Error parsing release notes: {e}")
        return []

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global cached_releases, cache_timestamp
    import time
    
    current_time = time.time()
    # Check cache and optional bypass
    bypass_cache = request.args.get('refresh', 'false').lower() == 'true'
    
    if cached_releases is None or bypass_cache or (current_time - cache_timestamp > CACHE_DURATION):
        releases = parse_release_notes()
        if releases:  # Only update cache if successfully parsed items
            cached_releases = releases
            cache_timestamp = current_time
            
    return jsonify(cached_releases or [])

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)
