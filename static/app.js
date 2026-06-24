// State Management
let allReleases = [];
let filteredReleases = [];
let activeType = 'all';
let searchQuery = '';
let selectedRelease = null;
let activeTemplate = 'default';

// DOM Elements
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');
const releasesContainer = document.getElementById('releases-container');
const resultsCount = document.getElementById('results-count');
const loader = document.getElementById('loader');
const noResults = document.getElementById('no-results');
const refreshBtn = document.getElementById('refresh-feed-btn');

// Composer DOM Elements
const composerDialog = document.getElementById('composer-dialog');
const closeModalBtn = document.getElementById('close-modal-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountText = document.getElementById('char-count-text');
const progressRing = document.querySelector('.progress-ring__circle');
const templateChips = document.querySelectorAll('.template-chip');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const shareTweetBtn = document.getElementById('share-tweet-btn');
const previewText = document.getElementById('preview-text');
const previewCardTitle = document.getElementById('preview-card-title');
const previewCardDesc = document.getElementById('preview-card-desc');

// Progress Ring Configuration
const ringRadius = 10;
const ringCircumference = 2 * Math.PI * ringRadius;
if (progressRing) {
    progressRing.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
    progressRing.style.strokeDashoffset = ringCircumference;
}

// Initial Setup
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Fetch Release Notes
async function fetchReleases(bypassCache = false) {
    showLoader();
    try {
        const url = bypassCache ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        if (!response.ok) throw new Error('Network response was not ok');
        allReleases = await response.json();
        applyFiltersAndRender();
    } catch (error) {
        console.error('Failed to fetch releases:', error);
        showNoResults('Error loading release notes. Please try again.');
    } finally {
        hideLoader();
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Search input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFiltersAndRender();
    });

    // Filter Buttons
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeType = btn.dataset.type;
            applyFiltersAndRender();
        });
    });

    // Refresh button
    refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Close Dialog
    closeModalBtn.addEventListener('click', () => {
        composerDialog.close();
    });

    // Sync Textarea to Live Preview and Character Counter
    tweetTextarea.addEventListener('input', () => {
        updateComposerUI();
    });

    // Template Selection
    templateChips.forEach(chip => {
        chip.addEventListener('click', () => {
            templateChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            activeTemplate = chip.dataset.template;
            generateTweetDraft();
        });
    });

    // Copy to Clipboard
    copyTweetBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(tweetTextarea.value)
            .then(() => {
                const originalText = copyTweetBtn.innerHTML;
                copyTweetBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                copyTweetBtn.style.borderColor = 'var(--color-change)';
                copyTweetBtn.style.color = 'var(--color-change)';
                setTimeout(() => {
                    copyTweetBtn.innerHTML = originalText;
                    copyTweetBtn.style.borderColor = '';
                    copyTweetBtn.style.color = '';
                }, 2000);
            })
            .catch(err => {
                console.error('Could not copy text: ', err);
            });
    });
}

// Show/Hide Loader
function showLoader() {
    loader.classList.remove('hidden');
    releasesContainer.classList.add('hidden');
    noResults.classList.add('hidden');
}

function hideLoader() {
    loader.classList.add('hidden');
    releasesContainer.classList.remove('hidden');
}

function showNoResults(message) {
    noResults.classList.remove('hidden');
    releasesContainer.classList.add('hidden');
    if (message) {
        noResults.querySelector('p').textContent = message;
    }
}

// Filter and render core logic
function applyFiltersAndRender() {
    filteredReleases = allReleases.filter(release => {
        // Filter by badge type
        const matchesType = activeType === 'all' || release.type.toLowerCase() === activeType;
        
        // Filter by search terms
        const matchesSearch = !searchQuery || 
            release.type.toLowerCase().includes(searchQuery) ||
            release.date.toLowerCase().includes(searchQuery) ||
            release.content_text.toLowerCase().includes(searchQuery);
            
        return matchesType && matchesSearch;
    });

    resultsCount.textContent = filteredReleases.length;

    if (filteredReleases.length === 0) {
        showNoResults('No release notes found matching your search.');
    } else {
        noResults.classList.add('hidden');
        releasesContainer.classList.remove('hidden');
        renderGroupedReleases();
    }
}

// Group releases by Date and render
function renderGroupedReleases() {
    releasesContainer.innerHTML = '';
    
    // Group items
    const groups = {};
    filteredReleases.forEach(item => {
        if (!groups[item.date]) {
            groups[item.date] = [];
        }
        groups[item.date].push(item);
    });

    // Render group
    Object.keys(groups).forEach(date => {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'date-group';
        
        const title = document.createElement('h3');
        title.className = 'date-group-title';
        title.textContent = date;
        groupDiv.appendChild(title);
        
        groups[date].forEach(item => {
            const card = document.createElement('article');
            card.className = 'release-card card-glass';
            
            const meta = document.createElement('div');
            meta.className = 'card-meta';
            
            const badge = document.createElement('span');
            badge.className = `type-badge badge-${item.type.toLowerCase()}`;
            badge.textContent = item.type;
            meta.appendChild(badge);
            
            const actions = document.createElement('div');
            actions.className = 'card-actions';
            
            // Tweet trigger button
            const tweetBtn = document.createElement('button');
            tweetBtn.className = 'btn btn-tweet-compose';
            tweetBtn.innerHTML = '<i class="fa-brands fa-x-twitter"></i> Compose';
            tweetBtn.addEventListener('click', () => openComposer(item));
            actions.appendChild(tweetBtn);
            
            // Original Link button
            if (item.link) {
                const linkBtn = document.createElement('a');
                linkBtn.href = item.link;
                linkBtn.target = '_blank';
                linkBtn.rel = 'noopener noreferrer';
                linkBtn.className = 'btn btn-link-original';
                linkBtn.innerHTML = '<i class="fa-solid fa-up-right-from-square"></i> Original';
                actions.appendChild(linkBtn);
            }
            
            meta.appendChild(actions);
            card.appendChild(meta);
            
            const body = document.createElement('div');
            body.className = 'card-body';
            body.innerHTML = item.content_html;
            card.appendChild(body);
            
            groupDiv.appendChild(card);
        });
        
        releasesContainer.appendChild(groupDiv);
    });
}

// Open Twitter Composer Modal
function openComposer(releaseItem) {
    selectedRelease = releaseItem;
    
    // Reset templates chips to default
    templateChips.forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.template === 'default') {
            chip.classList.add('active');
            activeTemplate = 'default';
        }
    });

    // Populate mock link preview details
    previewCardTitle.textContent = `BigQuery Update (${releaseItem.date})`;
    
    // Extract first sentence or text snippet for mock card description
    let cleanText = releaseItem.content_text;
    if (cleanText.length > 120) {
        cleanText = cleanText.substring(0, 117) + '...';
    }
    previewCardDesc.textContent = cleanText;

    // Generate the tweet draft
    generateTweetDraft();
    
    // Open Dialog
    composerDialog.showModal();
}

// Smart Tweet Draft Generator based on templates and length constraints
function generateTweetDraft() {
    if (!selectedRelease) return;
    
    const maxTweetLength = 280;
    const releaseText = selectedRelease.content_text;
    const link = selectedRelease.link || 'https://cloud.google.com/bigquery';
    
    // Template specifications
    let draft = '';
    
    if (activeTemplate === 'default') {
        // Blueprint: "Google Cloud #BigQuery [Type]: [Text] \n\nDetails: [Link] #GCP"
        const prefix = `Google Cloud #BigQuery ${selectedRelease.type}: `;
        const suffix = `\n\nDetails: ${link} #GoogleCloud`;
        const reservedLen = prefix.length + suffix.length;
        const availableLen = maxTweetLength - reservedLen;
        
        let bodyText = releaseText;
        if (bodyText.length > availableLen) {
            bodyText = truncateToWordBoundary(bodyText, availableLen - 3) + '...';
        }
        
        draft = `${prefix}${bodyText}${suffix}`;
        
    } else if (activeTemplate === 'bullet') {
        // Blueprint: "New in Google Cloud #BigQuery 🚀\n\n📌 [Text]\n\nRead: [Link]"
        const prefix = `New in Google Cloud #BigQuery 🚀\n\n📌 `;
        const suffix = `\n\nRead: ${link}`;
        const reservedLen = prefix.length + suffix.length;
        const availableLen = maxTweetLength - reservedLen;
        
        let bodyText = releaseText;
        if (bodyText.length > availableLen) {
            bodyText = truncateToWordBoundary(bodyText, availableLen - 3) + '...';
        }
        
        draft = `${prefix}${bodyText}${suffix}`;
        
    } else if (activeTemplate === 'hype') {
        // Blueprint: "Check out this new BigQuery feature! 🔥\n\n\"[Text]\"\n\nSee full notes: [Link] #GCP"
        const typeWord = selectedRelease.type.toLowerCase();
        const prefix = `Big update for #BigQuery! 🔥\n\n"`;
        const suffix = `"\n\nSee full notes: ${link} #CloudAI`;
        const reservedLen = prefix.length + suffix.length;
        const availableLen = maxTweetLength - reservedLen;
        
        let bodyText = releaseText;
        if (bodyText.length > availableLen) {
            bodyText = truncateToWordBoundary(bodyText, availableLen - 3) + '...';
        }
        
        draft = `${prefix}${bodyText}${suffix}`;
    }
    
    tweetTextarea.value = draft;
    updateComposerUI();
}

// Utility to truncate text at word boundaries
function truncateToWordBoundary(str, length) {
    if (str.length <= length) return str;
    const truncated = str.substring(0, length);
    // Find last space to make sure we don't truncate mid-word
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > length * 0.7) { // Only truncate to space if it doesn't shrink the text too much
        return truncated.substring(0, lastSpace);
    }
    return truncated;
}

// Update Composer UI elements: counter, preview, post links
function updateComposerUI() {
    const text = tweetTextarea.value;
    const textLength = text.length;
    const limit = 280;
    const remaining = limit - textLength;
    
    // Update count display
    charCountText.textContent = remaining;
    
    // Progress ring math
    if (progressRing) {
        const offset = ringCircumference - (Math.min(textLength, limit) / limit) * ringCircumference;
        progressRing.style.strokeDashoffset = offset;
        
        // Coloring classes
        if (remaining < 0) {
            progressRing.style.stroke = 'var(--color-issue)';
            charCountText.style.color = 'var(--color-issue)';
        } else if (remaining < 40) {
            progressRing.style.stroke = 'var(--color-breaking)';
            charCountText.style.color = 'var(--color-breaking)';
        } else {
            progressRing.style.stroke = 'var(--color-feature)';
            charCountText.style.color = 'var(--text-secondary)';
        }
    }
    
    // Live Mock Text update
    previewText.textContent = text;
    
    // Handle formatting in mock preview (hashtags, handles, URLs highlighted blue)
    let formattedText = escapeHtml(text);
    
    // Highlight hashtags
    formattedText = formattedText.replace(/#(\w+)/g, '<span style="color: var(--twitter-blue); cursor: pointer;">#$1</span>');
    // Highlight handles
    formattedText = formattedText.replace(/@(\w+)/g, '<span style="color: var(--twitter-blue); cursor: pointer;">@$1</span>');
    // Highlight links
    formattedText = formattedText.replace(/(https?:\/\/[^\s]+)/g, '<span style="color: var(--twitter-blue); cursor: pointer;">$1</span>');
    
    previewText.innerHTML = formattedText;
    
    // Setup Action post link
    if (textLength === 0 || remaining < 0) {
        shareTweetBtn.classList.add('disabled');
        shareTweetBtn.removeAttribute('href');
        shareTweetBtn.style.pointerEvents = 'none';
        shareTweetBtn.style.opacity = '0.5';
    } else {
        shareTweetBtn.classList.remove('disabled');
        shareTweetBtn.style.pointerEvents = 'auto';
        shareTweetBtn.style.opacity = '1';
        
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        shareTweetBtn.setAttribute('href', twitterIntentUrl);
    }
}

// Simple HTML escaping helper
function escapeHtml(string) {
    return String(string)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
