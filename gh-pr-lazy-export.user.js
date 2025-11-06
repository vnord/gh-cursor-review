// ==UserScript==
// @name         GH PR → Lazy Export to Cursor
// @namespace    ari.tools
// @version      4.3.0
// @description  Auto-attach export links to PR comments and threads
// @match        https://github.com/*
// @run-at       document-end
// @noframes
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';
  
  const CMD = 'import-pr-review';
  const DEBUG = true;

  const log = (...args) => {
    if (DEBUG) {
      try {
        if (typeof console !== 'undefined' && console.log) {
          console.log('[GH-PR-Export]', ...args);
        }
      } catch (e) {}
    }
  };

  try {
    log('Script starting...');
    
    if (typeof window !== 'undefined') {
      window.__ghPRExportLoaded = true;
      window.__ghPRExportVersion = '4.3.0';
    }

    const addStyles = () => {
      try {
        GM_addStyle(`
          .ai-export-link{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            width:20px;
            height:20px;
            margin-left:6px;
            cursor:pointer;
            color:var(--fgColor-muted, #656d76);
            text-decoration:none;
            border-radius:4px;
            transition:all 0.15s ease;
            background:transparent;
            border:none;
            padding:0;
            vertical-align:middle;
          }
          .ai-export-link:hover{
            color:var(--fgColor-accent, #0969da);
            background:var(--bgColor-muted, #f6f8fa);
          }
          .ai-export-link svg{
            width:14px;
            height:14px;
          }
          .gh-pr-export-toast{
            position:fixed;
            top:20px;
            right:20px;
            background:var(--bgColor-default, #fff);
            border:1px solid var(--borderColor-default, #d1d9e0);
            border-radius:6px;
            padding:12px 16px;
            box-shadow:0 8px 24px rgba(0,0,0,0.12);
            z-index:10000;
            font-size:14px;
            color:var(--fgColor-default, #1f2328);
            max-width:400px;
            animation:gh-pr-export-toast-slide-in 0.2s ease-out;
            pointer-events:auto;
          }
          @keyframes gh-pr-export-toast-slide-in{
            from{
              transform:translateX(100%);
              opacity:0;
            }
            to{
              transform:translateX(0);
              opacity:1;
            }
          }
          .gh-pr-export-toast-fade-out{
            animation:gh-pr-export-toast-fade-out 0.2s ease-out forwards;
          }
          @keyframes gh-pr-export-toast-fade-out{
            to{
              opacity:0;
              transform:translateX(100%);
            }
          }
        `);
      } catch (e) {
        log('GM_addStyle failed, using inline style:', e);
        const style = document.createElement('style');
        style.textContent = `
          .ai-export-link{
            display:inline-flex;
            align-items:center;
            justify-content:center;
            width:20px;
            height:20px;
            margin-left:6px;
            cursor:pointer;
            color:var(--fgColor-muted, #656d76);
            text-decoration:none;
            border-radius:4px;
            transition:all 0.15s ease;
            background:transparent;
            border:none;
            padding:0;
            vertical-align:middle;
          }
          .ai-export-link:hover{
            color:var(--fgColor-accent, #0969da);
            background:var(--bgColor-muted, #f6f8fa);
          }
          .ai-export-link svg{
            width:14px;
            height:14px;
          }
          .gh-pr-export-toast{
            position:fixed;
            top:20px;
            right:20px;
            background:var(--bgColor-default, #fff);
            border:1px solid var(--borderColor-default, #d1d9e0);
            border-radius:6px;
            padding:12px 16px;
            box-shadow:0 8px 24px rgba(0,0,0,0.12);
            z-index:10000;
            font-size:14px;
            color:var(--fgColor-default, #1f2328);
            max-width:400px;
            animation:gh-pr-export-toast-slide-in 0.2s ease-out;
            pointer-events:auto;
          }
          @keyframes gh-pr-export-toast-slide-in{
            from{
              transform:translateX(100%);
              opacity:0;
            }
            to{
              transform:translateX(0);
              opacity:1;
            }
          }
          .gh-pr-export-toast-fade-out{
            animation:gh-pr-export-toast-fade-out 0.2s ease-out forwards;
          }
          @keyframes gh-pr-export-toast-fade-out{
            to{
              opacity:0;
              transform:translateX(100%);
            }
          }
        `;
        (document.head || document.documentElement).appendChild(style);
      }
    };

    if (document.head || document.documentElement) {
      addStyles();
    } else {
      const checkReady = setInterval(() => {
        if (document.head || document.documentElement) {
          clearInterval(checkReady);
          addStyles();
        }
      }, 100);
      setTimeout(() => clearInterval(checkReady), 5000);
    }

    log('Script loaded on:', location.href);
    
    const scriptMarker = document.createElement('div');
    scriptMarker.id = 'gh-pr-export-script-loaded';
    scriptMarker.style.display = 'none';
    (document.head || document.documentElement).appendChild(scriptMarker);

    const isPR = () => /^\/[^/]+\/[^/]+\/pull\/\d+/.test(location.pathname);
    const parsePR = () => {
      const m = location.pathname.match(/^\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
      return m ? { owner: m[1], repo: m[2], pr: m[3] } : null;
    };

    function showToast(message, duration = 3000) {
      // Remove any existing toast
      const existing = document.querySelector('.gh-pr-export-toast');
      if (existing) {
        existing.classList.add('gh-pr-export-toast-fade-out');
        setTimeout(() => existing.remove(), 200);
      }

      const toast = document.createElement('div');
      toast.className = 'gh-pr-export-toast';
      toast.textContent = message;
      document.body.appendChild(toast);

      setTimeout(() => {
        toast.classList.add('gh-pr-export-toast-fade-out');
        setTimeout(() => toast.remove(), 200);
      }, duration);
    }

    async function deeplink(argsObj){
      const args = Object.entries(argsObj).map(([k,v]) => `${k}=${encodeURIComponent(String(v))}`).join(';');
      
      log('Exporting PR review...', argsObj);
      
      const scriptPath = '~/.cursor/scripts/fetch_pr_review_gh.js';
      const commandToRun = `node ${scriptPath} "${args}"`;
      
      // Copy the command to clipboard
      try {
        await navigator.clipboard.writeText(commandToRun);
        log('Command copied to clipboard');
        
        // Show toast notification
        showToast('Command copied! Paste in Cursor terminal', 4000);
      } catch (e) {
        log('Clipboard API failed:', e);
        // Fallback: show toast with command
        showToast('⚠️ Copy failed. Command: ' + commandToRun.substring(0, 50) + '...', 5000);
      }
    }

    function exportWholePR(){
      const pr = parsePR(); if (!pr) return;
      deeplink({ mode: 'pr', repo: `${pr.owner}/${pr.repo}`, pr: pr.pr, url: location.href });
    }

    function exportThread(threadEl){
      const pr = parsePR(); if (!pr) return;
      
      // Try multiple ways to extract comment/thread ID
      let threadId =
        threadEl.getAttribute('data-thread-id') ||
        threadEl.getAttribute('data-comment-id') ||
        threadEl.querySelector('[data-thread-id]')?.getAttribute('data-thread-id') ||
        threadEl.querySelector('[data-comment-id]')?.getAttribute('data-comment-id') || '';
      
      // If still empty, try to extract from URL hash or href
      if (!threadId) {
        // Check for discussion link in the thread
        const discussionLink = threadEl.querySelector('a[href*="#discussion_r"]');
        if (discussionLink) {
          const match = discussionLink.href.match(/#discussion_r(\d+)/);
          if (match) threadId = match[1];
        }
        
        // Check current URL hash
        if (!threadId && location.hash) {
          const match = location.hash.match(/discussion_r(\d+)/);
          if (match) threadId = match[1];
        }
      }
      
      deeplink({
        mode: 'thread',
        repo: `${pr.owner}/${pr.repo}`,
        pr: pr.pr,
        thread_id: threadId,
        url: location.href
      });
    }

    function findActionBars(commentEl) {
      const bars = [];
      const seen = new Set();
      
      const addBar = (bar) => {
        if (bar && !seen.has(bar) && document.contains(bar)) {
          seen.add(bar);
          bars.push(bar);
        }
      };
      
      const isThreadComment = commentEl.closest('.review-thread') || 
                              commentEl.closest('.js-inline-comments-container') ||
                              commentEl.querySelector('.js-resolvable-timeline-thread-form');
      
      if (isThreadComment) {
        const resolveForm = commentEl.querySelector('.js-resolvable-timeline-thread-form');
        if (resolveForm) {
          const formActionDiv = resolveForm.querySelector('.d-flex.flex-items-center');
          if (formActionDiv && formActionDiv.querySelector('button')) {
            addBar(formActionDiv);
          }
        }
        
        const resolveButton = commentEl.querySelector('button[data-disable-with*="Resolv"]');
        if (resolveButton) {
          const resolveContainer = resolveButton.closest('.d-flex.flex-items-center') || 
                                   resolveButton.closest('.d-flex.flex-justify-between') ||
                                   resolveButton.parentElement;
          if (resolveContainer) {
            addBar(resolveContainer);
          }
        }
        
        const replyTextarea = commentEl.querySelector('textarea[placeholder*="Reply"], textarea[placeholder*="reply"]');
        if (replyTextarea) {
          const replyContainer = replyTextarea.closest('.d-flex.flex-justify-between') ||
                                 replyTextarea.closest('.d-flex') ||
                                 replyTextarea.parentElement;
          if (replyContainer) {
            addBar(replyContainer);
          }
        }
      }
      
      const replyTextarea = commentEl.querySelector('textarea[placeholder*="Reply"], textarea[placeholder*="reply"]');
      if (replyTextarea) {
        const replyContainer = replyTextarea.closest('.d-flex') || 
                              replyTextarea.closest('[role="group"]') || 
                              replyTextarea.parentElement;
        if (replyContainer) {
          addBar(replyContainer);
        }
      }
      
      const resolveButtons = commentEl.querySelectorAll('button[data-disable-with*="Resolv"], button');
      for (const resolveButton of resolveButtons) {
        if (resolveButton.textContent.includes('Resolve')) {
          const resolveContainer = resolveButton.closest('.d-flex.flex-items-center') || 
                                  resolveButton.closest('.js-resolvable-timeline-thread-form') || 
                                  resolveButton.parentElement;
          if (resolveContainer) {
            addBar(resolveContainer);
            break;
          }
        }
      }
      
      const resolveForm = commentEl.querySelector('.js-resolvable-timeline-thread-form');
      if (resolveForm) {
        const formActionDiv = resolveForm.querySelector('.d-flex.flex-items-center');
        if (formActionDiv) {
          addBar(formActionDiv);
        } else {
          addBar(resolveForm);
        }
      }
      
      const hideButton = commentEl.querySelector('.js-comment-hide-button, button[aria-label*="Hide"]');
      if (hideButton) {
        const menu = hideButton.closest('details-menu') || 
                    hideButton.closest('.dropdown-menu') || 
                    hideButton.closest('[role="menu"]') ||
                    hideButton.parentElement;
        if (menu) {
          const menuContainer = menu.querySelector('.dropdown-menu') || menu.querySelector('[role="menu"]') || menu;
          if (menuContainer.querySelector('button, a')) {
            addBar(menuContainer);
          }
        }
      }
      
      const dropdownMenu = commentEl.querySelector('details-menu .dropdown-menu, details-menu [role="menu"]');
      if (dropdownMenu && dropdownMenu.querySelector('button, a')) {
        addBar(dropdownMenu);
      }
      
      const timelineActions = commentEl.querySelector('.timeline-comment-actions');
      if (timelineActions && !timelineActions.querySelector('.js-comment-header-actions-deferred-include-fragment')) {
        addBar(timelineActions);
      }
      
      if (bars.length === 0) {
        const roleGroups = commentEl.querySelectorAll('[role="group"]');
        roleGroups.forEach(g => {
          if (g.textContent.includes('Reply') || g.textContent.includes('Resolve')) {
            addBar(g);
          }
        });
      }
      
      if (bars.length === 0) {
        const flexContainers = commentEl.querySelectorAll('.d-flex.flex-items-center, .d-flex.flex-justify-between');
        flexContainers.forEach(c => {
          if ((c.textContent.includes('Reply') || c.textContent.includes('Resolve')) && 
              c.querySelector('button, textarea')) {
            addBar(c);
          }
        });
      }
      
      return bars;
    }

    const dropdownObservers = new WeakMap();
    
    function addLinkToDropdown(commentEl, threadEl) {
      const selectors = [
        'summary[role="button"]',
        'button[aria-label*="More"]',
        'button[aria-label*="more"]',
        '.js-comment-header-actions-deferred-include-fragment summary',
        'details summary',
        '.timeline-comment-actions summary',
        'summary.btn'
      ];
      
      let dropdownTrigger = null;
      let details = null;
      
      for (const sel of selectors) {
        dropdownTrigger = commentEl.querySelector(sel);
        if (dropdownTrigger) {
          details = dropdownTrigger.closest('details');
          if (details) {
            log(`Found dropdown trigger with selector: ${sel}`);
            break;
          }
        }
      }
      
      if (!details) {
        details = commentEl.querySelector('details');
        if (details) {
          dropdownTrigger = details.querySelector('summary');
        }
      }
      
      if (!details) {
        log('No details element found after searching');
        return false;
      }
      
      const hasObserver = dropdownObservers.has(details);
      log(`Found details element, hasObserver: ${hasObserver}, Open: ${details.hasAttribute('open')}`);
      
      if (hasObserver) {
        log('Observer already exists, but will attach click listener anyway');
      }
      
      const checkAndAdd = () => {
        const menu = details.querySelector('.dropdown-menu, [role="menu"]');
        if (!menu) {
          log('Menu not found in details element');
          return false;
        }
        
        if (menu.querySelector('.ai-export-link[data-gh-pr-export="true"]')) {
          return true;
        }
        
        const hideButton = menu.querySelector('.js-comment-hide-button, button[aria-label*="Hide"], button[aria-label*="hide"]');
        if (hideButton) {
          const a = document.createElement('button');
          a.type = 'button';
          a.role = 'menuitem';
          a.className = 'dropdown-item btn-link ai-export-link';
          a.textContent = 'Export to Cursor';
          a.setAttribute('data-gh-pr-export', 'true');
          a.style.cssText = 'width:100%;text-align:left;padding:8px 16px;font-size:14px;cursor:pointer;color:var(--fgColor-default, #24292f);text-decoration:none;background:none;border:none';
          a.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            details.removeAttribute('open');
            exportThread(threadEl);
          });
          hideButton.parentElement.insertBefore(a, hideButton);
          log('Added export link to dropdown menu via trigger');
          return true;
        }
        log('Hide button not found in menu');
        return false;
      };
      
      if (details.hasAttribute('open')) {
        return checkAndAdd();
      } else {
        let retryCount = 0;
        const maxRetries = 10;
        let observer = null;
        
        const tryAdd = () => {
          const menu = details.querySelector('.dropdown-menu, [role="menu"]');
          const isOpen = details.hasAttribute('open') || menu;
          log(`Trying to add link to dropdown (attempt ${retryCount + 1}/${maxRetries}), menu exists: ${!!menu}, isOpen: ${isOpen}`);
          
          if (checkAndAdd()) {
            if (observer) {
              observer.disconnect();
              dropdownObservers.delete(details);
            }
            return true;
          }
          retryCount++;
          if (retryCount < maxRetries && isOpen) {
            setTimeout(tryAdd, 150);
          } else if (retryCount >= maxRetries) {
            log(`Failed to add link after ${maxRetries} attempts. Menu exists: ${!!menu}, details open: ${details.hasAttribute('open')}`);
          }
          return false;
        };
        
        const handleOpen = () => {
          log('Dropdown opened, attempting to add link');
          retryCount = 0;
          setTimeout(tryAdd, 500);
        };
        
        if (!hasObserver) {
          observer = new MutationObserver((mutations) => {
            const hasOpen = details.hasAttribute('open');
            const hasMenu = details.querySelector('.dropdown-menu, [role="menu"], details-menu .dropdown-menu');
            
            const menuAdded = mutations.some(m => {
              return Array.from(m.addedNodes).some(node => {
                if (node.nodeType !== 1) return false;
                return node.classList?.contains('dropdown-menu') || 
                       node.getAttribute('role') === 'menu' ||
                       node.querySelector?.('.dropdown-menu, [role="menu"]');
              });
            });
            
            if (hasOpen || hasMenu || menuAdded) {
              log('MutationObserver detected menu change, triggering handleOpen');
              handleOpen();
            }
          });
          observer.observe(details, { attributes: true, attributeFilter: ['open'] });
          observer.observe(details, { childList: true, subtree: true });
          dropdownObservers.set(details, observer);
          log('MutationObserver set up for details element');
        } else {
          observer = dropdownObservers.get(details);
          log('Using existing observer');
        }
        
        const clickHandler = (e) => {
          if (e.target.closest('details') === details || e.target === dropdownTrigger || e.target.closest('summary') === dropdownTrigger) {
            log('Dropdown trigger clicked, waiting for menu to load...', e.target);
            setTimeout(handleOpen, 800);
          }
        };
        
        if (dropdownTrigger) {
          log(`Attaching click listener to dropdown trigger: ${dropdownTrigger.tagName}, classes: ${dropdownTrigger.className}`);
          dropdownTrigger.addEventListener('click', clickHandler, { once: false, capture: true });
          
          const summary = details.querySelector('summary');
          if (summary && summary !== dropdownTrigger) {
            log('Also attaching to summary element');
            summary.addEventListener('click', clickHandler, { once: false, capture: true });
          }
        } else {
          log('No dropdown trigger found, cannot attach click listener');
        }
        
        details.addEventListener('click', clickHandler, { once: false, capture: true });
        log('Attached click listener to details element as well');
        setTimeout(() => {
          if (observer) {
            observer.disconnect();
            dropdownObservers.delete(details);
          }
        }, 30000);
        log('Set up observer for dropdown, will add link when menu opens');
        return true;
      }
    }

    function addThreadButtons() {
      try {
        log('addThreadButtons called');
        log('Current URL:', location.href);
        log('Is PR?', isPR());
        
        const allComments = document.querySelectorAll('.timeline-comment, .review-thread, [data-comment-id], .js-comment');
        const threads = Array.from(allComments);
        log(`Found ${threads.length} comment elements total`);
        
        const reviewThreadComments = document.querySelectorAll('.review-thread .js-comment, .review-comment-contents');
        log(`Found ${reviewThreadComments.length} review thread comment elements`);
        
        if (threads.length === 0) {
          log('No threads found at all');
          return;
        }

        let added = 0;
        threads.forEach((t, idx) => {
          try {
            if (t.querySelector('.ai-export-link[data-gh-pr-export="true"]')) {
              return;
            }
            
            let commentEl = t;
            
            if (t.classList.contains('review-thread')) {
              commentEl = t;
            } else if (t.classList.contains('timeline-comment')) {
              commentEl = t;
            } else {
              const reviewThread = t.closest('.review-thread');
              if (reviewThread) {
                commentEl = reviewThread;
              } else {
                const timelineComment = t.closest('.timeline-comment');
                if (timelineComment) {
                  commentEl = timelineComment;
                } else {
                  commentEl = t.querySelector('.js-comment-container') || 
                             t.querySelector('[data-comment-id]') ||
                             t.querySelector('.timeline-comment') ||
                             t.querySelector('article') ||
                             t;
                }
              }
            }

            log(`Thread ${idx}: Found comment element:`, commentEl.className, commentEl.tagName);
            
            let actualComment = commentEl;
            if (commentEl.classList.contains('review-thread')) {
              const firstComment = commentEl.querySelector('.js-comment, .review-comment-contents, [data-comment-id]');
              if (firstComment) {
                actualComment = firstComment;
                log(`Thread ${idx}: Using first comment inside review thread`);
              }
            }

            const header = actualComment.querySelector('.timeline-comment-header, .comment-header, h3, h4, .d-flex.flex-items-center');
            const timestamp = actualComment.querySelector('relative-time, time, .timestamp, [datetime]');
            const timestampLink = actualComment.querySelector('a.js-timestamp, a[href*="#discussion"], a[href*="#issuecomment"]');
            
            log(`Thread ${idx}: Found timestamp link:`, !!timestampLink, 'timestamp:', !!timestamp, 'header:', !!header);
            
            if (timestampLink || timestamp || header) {
              const targetEl = timestampLink || timestamp || header;
              if (targetEl && !targetEl.parentElement.querySelector('.ai-export-link[data-gh-pr-export="true"]')) {
                const a = document.createElement('button');
                a.type = 'button';
                a.className = 'ai-export-link';
                a.setAttribute('data-gh-pr-export', 'true');
                a.setAttribute('aria-label', 'Export to Cursor');
                a.title = 'Export to Cursor';
                a.innerHTML = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>`;
                a.addEventListener('click', e => {
                  e.preventDefault();
                  e.stopPropagation();
                  exportThread(t);
                });
                
                if (timestampLink) {
                  timestampLink.parentElement.insertBefore(a, timestampLink.nextSibling);
                  log(`Added export link after timestamp link for thread ${idx}`);
                } else if (timestamp) {
                  const parent = timestamp.closest('a') || timestamp.parentElement;
                  parent.parentElement.insertBefore(a, parent.nextSibling);
                  log(`Added export link after timestamp for thread ${idx}`);
                } else if (header) {
                  header.appendChild(a);
                  log(`Added export link to header for thread ${idx}`);
                }
                added++;
                return;
              }
            }
            
            const actionBars = findActionBars(commentEl);
            if (actionBars.length === 0) {
              log(`No timestamp/header found for comment ${idx}, trying to append directly`);
              const a = document.createElement('button');
              a.type = 'button';
              a.className = 'ai-export-link';
              a.setAttribute('data-gh-pr-export', 'true');
              a.setAttribute('aria-label', 'Export to Cursor');
              a.title = 'Export to Cursor';
              a.innerHTML = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>`;
              a.style.cssText = 'display:inline-flex;margin-top:8px';
              a.addEventListener('click', e => {
                e.preventDefault(); 
                e.stopPropagation();
                exportThread(t);
              });
              commentEl.appendChild(a);
              added++;
              log(`Added export link directly to comment ${idx}`);
              return;
            }

            log(`Thread ${idx}: Found ${actionBars.length} action bar(s)`);
            actionBars.forEach((bar, i) => {
              log(`  Action bar ${i}:`, bar.className, bar.tagName, 'children:', bar.children.length, 'text:', bar.textContent.substring(0, 50));
            });

            actionBars.forEach((actionBar, barIdx) => {
              if (actionBar.querySelector('.ai-export-link[data-gh-pr-export="true"]')) {
                log(`Thread ${idx} action bar ${barIdx} already has export link`);
                return;
              }

              if (actionBar.classList.contains('js-comment-header-actions-deferred-include-fragment')) {
                log(`Thread ${idx}: Skipping deferred fragment, waiting for actual content`);
                return;
              }

              let actualMenu = actionBar;
              if (actionBar.tagName === 'DETAILS-MENU') {
                const innerMenu = actionBar.querySelector('.dropdown-menu, [role="menu"]');
                if (innerMenu && innerMenu.querySelector('button, a')) {
                  actualMenu = innerMenu;
                  log(`Thread ${idx}: Found inner menu container with items`);
                } else {
                  log(`Thread ${idx}: details-menu has no items yet, skipping`);
                  return;
                }
              }
              
              const isDropdownMenu = actualMenu.classList.contains('dropdown-menu') || 
                                    actualMenu.getAttribute('role') === 'menu' ||
                                    actualMenu.tagName === 'DETAILS-MENU' ||
                                    actualMenu.closest('details-menu');
              
              const a = document.createElement(isDropdownMenu ? 'button' : 'a');
              a.textContent = 'Export to Cursor';
              if (isDropdownMenu) {
                a.type = 'button';
                a.role = 'menuitem';
                a.className = 'dropdown-item btn-link ai-export-link';
              } else {
                a.href = '#';
                a.className = 'ai-export-link';
              }
              a.setAttribute('data-gh-pr-export', 'true');
              
              const isResolveForm = actionBar.closest('.js-resolvable-timeline-thread-form') || 
                                    actionBar.classList.contains('js-resolvable-timeline-thread-form');
              
              if (isDropdownMenu) {
                a.style.cssText = 'width:100%;text-align:left;padding:8px 16px;font-size:14px;cursor:pointer;color:var(--fgColor-default, #24292f);text-decoration:none;background:none;border:none';
              } else if (isResolveForm) {
                a.style.cssText = 'margin-left:12px;font-size:12px;cursor:pointer;color:var(--fgColor-accent, #0969da);text-decoration:none;font-weight:500;white-space:nowrap;display:inline-flex;align-items:center;line-height:20px';
              } else {
                a.style.cssText = 'font-size:12px;margin-left:8px;cursor:pointer;color:var(--fgColor-accent, #0969da);text-decoration:none;font-weight:500;white-space:nowrap;display:inline-block;vertical-align:middle';
              }
              
              if (isDropdownMenu) {
                const hideButton = actualMenu.querySelector('.js-comment-hide-button, button[aria-label*="Hide"]');
                if (hideButton) {
                  log(`Thread ${idx}: Inserting export link before Hide button in dropdown`);
                  hideButton.parentElement.insertBefore(a, hideButton);
                } else {
                  const firstMenuItem = actualMenu.querySelector('button[role="menuitem"], a[role="menuitem"], .dropdown-item');
                  if (firstMenuItem) {
                    log(`Thread ${idx}: Inserting export link before first menu item`);
                    firstMenuItem.parentElement.insertBefore(a, firstMenuItem);
                  } else {
                    log(`Thread ${idx}: Appending export link to dropdown menu`);
                    actualMenu.appendChild(a);
                  }
                }
              } else {
                const existingButton = actionBar.querySelector('button, a[href="#"]');
                if (existingButton && existingButton.parentElement === actionBar) {
                  log(`Thread ${idx}: Inserting link after existing button`, existingButton.tagName, existingButton.className);
                  actionBar.insertBefore(a, existingButton.nextSibling);
                } else if (existingButton && existingButton.parentElement) {
                  const parent = existingButton.parentElement;
                  if (!parent.classList.contains('js-comment-header-actions-deferred-include-fragment')) {
                    log(`Thread ${idx}: Inserting link after existing button in parent`, parent.className);
                    parent.insertBefore(a, existingButton.nextSibling);
                  } else {
                    log(`Thread ${idx}: Parent is deferred fragment, appending to action bar instead`);
                    actionBar.appendChild(a);
                  }
                } else {
                  log(`Thread ${idx}: Appending link to action bar`, actionBar.className, 'children:', actionBar.children.length);
                  actionBar.appendChild(a);
                }
              }
              
              log(`Thread ${idx}: Link element created:`, a.outerHTML.substring(0, 100));
              
              a.addEventListener('click', e => {
                e.preventDefault(); 
                e.stopPropagation();
                if (isDropdownMenu) {
                  const details = actionBar.closest('details');
                  if (details) {
                    details.removeAttribute('open');
                  }
                }
                exportThread(t);
              });
              
              setTimeout(() => {
                if (!document.contains(a)) {
                  log(`Thread ${idx}: Link was removed! Re-adding...`);
                  const replyTextarea = commentEl.querySelector('textarea[placeholder*="Reply"]');
                  const resolveBtn = commentEl.querySelector('button[data-disable-with*="Resolv"]');
                  const dropdown = commentEl.querySelector('.dropdown-menu, [role="menu"]');
                  
                  if (dropdown && document.contains(dropdown)) {
                    const newA = a.cloneNode(true);
                    newA.addEventListener('click', e => {
                      e.preventDefault();
                      e.stopPropagation();
                      exportThread(t);
                    });
                    dropdown.appendChild(newA);
                    log(`Thread ${idx}: Re-added link to dropdown`);
                  } else if (replyTextarea) {
                    const replyContainer = replyTextarea.closest('.d-flex') || replyTextarea.parentElement;
                    if (replyContainer && document.contains(replyContainer)) {
                      replyContainer.appendChild(a);
                      log(`Thread ${idx}: Re-added link to reply container`);
                    }
                  } else if (resolveBtn) {
                    const resolveContainer = resolveBtn.closest('.d-flex.flex-items-center') || resolveBtn.parentElement;
                    if (resolveContainer && document.contains(resolveContainer)) {
                      resolveContainer.appendChild(a);
                      log(`Thread ${idx}: Re-added link to resolve container`);
                    }
                  }
                } else {
                  log(`Thread ${idx}: Link still in DOM, visible:`, window.getComputedStyle(a).display !== 'none');
                }
              }, 500);
              
              added++;
              log(`Added export link to thread ${idx} via action bar ${barIdx} (${isDropdownMenu ? 'dropdown' : 'inline'})`);
            });
          } catch (e) {
            log('Error adding link to thread:', e, e.stack);
          }
        });
        
        if (added > 0) {
          log(`Successfully added ${added} export links`);
        }
      } catch (e) {
        log('Error in addThreadButtons:', e);
      }
    }

    function addPRExportLink() {
      if (document.querySelector('.ai-pr-export-link')) return;
      
      const headerSelectors = [
        '.gh-header-actions',
        '.gh-header-meta',
        '.gh-header-title',
        '.gh-header-show'
      ];
      
      let prHeader = null;
      for (const sel of headerSelectors) {
        prHeader = document.querySelector(sel);
        if (prHeader) {
          log(`Found PR header with selector: ${sel}`);
          break;
        }
      }
      
      if (!prHeader) {
        log('No PR header found');
        return;
      }

      const a = document.createElement('button');
      a.type = 'button';
      a.className = 'ai-pr-export-link';
      a.setAttribute('data-gh-pr-export', 'true');
      a.setAttribute('aria-label', 'Export PR to Cursor');
      a.title = 'Export PR to Cursor';
      a.innerHTML = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;margin-right:6px">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg><span>Export PR to Cursor</span>`;
      a.style.cssText = 'margin-left:12px;display:inline-flex;align-items:center;padding:5px 12px;font-size:14px;cursor:pointer;color:var(--fgColor-default);background:var(--button-default-bgColor);border:1px solid var(--button-default-borderColor-rest);border-radius:6px;font-weight:500;transition:all 0.15s ease';
      a.addEventListener('mouseover', () => {
        a.style.background = 'var(--button-default-bgColor-hover)';
        a.style.borderColor = 'var(--button-default-borderColor-hover)';
      });
      a.addEventListener('mouseout', () => {
        a.style.background = 'var(--button-default-bgColor)';
        a.style.borderColor = 'var(--button-default-borderColor-rest)';
      });
      a.addEventListener('click', e => {
        e.preventDefault();
        exportWholePR();
      });
      prHeader.appendChild(a);
      log('Added PR export link');
    }

    let initTimeout = null;
    function init() {
      if (!isPR()) return;
      if (initTimeout) return;
      
      initTimeout = requestAnimationFrame(() => {
        initTimeout = null;
        addThreadButtons();
        addPRExportLink();
      });
    }

    let observerTimeout = null;
    const observer = new MutationObserver((mutations) => {
      if (observerTimeout) return;
      
      const hasRelevantChanges = mutations.some(m => {
        const addedNodes = Array.from(m.addedNodes);
        const removedNodes = Array.from(m.removedNodes);
        
        const hasNewComments = addedNodes.some(node => 
          node.nodeType === 1 && (
            node.classList?.contains('timeline-comment') ||
            node.querySelector?.('.timeline-comment')
          )
        );
        
        const hasRemovedLinks = removedNodes.some(node =>
          node.nodeType === 1 && (
            node.classList?.contains('ai-export-link') ||
            node.querySelector?.('.ai-export-link')
          )
        );
        
        const hasLoadedButtons = addedNodes.some(node =>
          node.nodeType === 1 && (
            node.querySelector?.('textarea[placeholder*="Reply"]') ||
            node.querySelector?.('button[data-disable-with*="Resolv"]') ||
            (node.tagName === 'BUTTON' && node.textContent.includes('Resolve'))
          )
        );
        
        const hasReplacedFragment = removedNodes.some(node =>
          node.nodeType === 1 && node.classList?.contains('js-comment-header-actions-deferred-include-fragment')
        );
        
        const hasMenuItems = addedNodes.some(node =>
          node.nodeType === 1 && (
            node.classList?.contains('js-comment-hide-button') ||
            node.classList?.contains('dropdown-item') ||
            (node.tagName === 'BUTTON' && node.getAttribute('role') === 'menuitem')
          )
        );
        
        return hasNewComments || hasRemovedLinks || hasLoadedButtons || hasReplacedFragment || hasMenuItems;
      });
      
      if (!hasRelevantChanges) return;
      
      observerTimeout = setTimeout(() => {
        observerTimeout = null;
        if (isPR()) {
          addThreadButtons();
          addPRExportLink();
        }
      }, 300);
    });

    function startObserving() {
      if (!isPR()) return;
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
      log('Started observing DOM changes');
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
          init();
          startObserving();
        }, 500);
      });
    } else {
      setTimeout(() => {
        init();
        startObserving();
      }, 500);
    }

    document.addEventListener('pjax:end', () => {
      setTimeout(() => {
        init();
        startObserving();
      }, 500);
    });

    let retryCount = 0;
    const maxRetries = 3;
    const retryInterval = setInterval(() => {
      if (!isPR()) {
        clearInterval(retryInterval);
        return;
      }
      retryCount++;
      if (DEBUG) log(`Retry attempt ${retryCount}/${maxRetries}`);
      addThreadButtons();
      addPRExportLink();
      if (retryCount >= maxRetries) {
        if (DEBUG) log('Max retries reached, stopping');
        clearInterval(retryInterval);
      }
    }, 3000);

    log('Initialization complete');
    
    if (typeof window !== 'undefined') {
      window.ghPRExportScriptLoaded = true;
      log('Script marker set on window object');
    }
    
    const verifyScript = () => {
      const marker = document.getElementById('gh-pr-export-script-loaded');
      if (marker) {
        log('✓ Script marker found in DOM');
      } else {
        log('✗ Script marker NOT found in DOM');
      }
      if (window.ghPRExportScriptLoaded) {
        log('✓ Script marker found on window object');
      } else {
        log('✗ Script marker NOT found on window object');
      }
    };
    
    setTimeout(verifyScript, 1000);
  
  } catch (e) {
    try {
      console.error('[GH-PR-Export] Fatal error:', e);
      console.error('[GH-PR-Export] Stack:', e.stack);
    } catch (consoleError) {
      alert('GH-PR-Export script error: ' + e.message);
    }
  }
})();
