// js/include.js

class HTMLInclude {
  static getPathInfo() {
    // 標準化路徑（兼容本地 Windows 反斜線與標準 URL 斜線）
    const pathname = window.location.pathname.replace(/\\/g, '/');
    const isSub = pathname.includes('/class/');
    const rootPrefix = isSub ? '../' : '';

    // 判斷是否為首頁 index.html
    const filename = pathname.substring(pathname.lastIndexOf('/') + 1);
    const isIndex = (filename === '' || filename === 'index.html' || pathname.endsWith('/'));

    return { isSub, rootPrefix, isIndex, filename };
  }

  static async loadComponent(containerId, filePath) {
    const container = document.getElementById(containerId);
    if (!container) {
      console.error(`找不到元素: ${containerId}`);
      return;
    }

    try {
      const response = await fetch(filePath);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();
      container.innerHTML = html;

      const navbar = container.querySelector('[data-source="site"]');
      if (navbar) {
        await SiteData.hydrate(navbar, { reportError: false });
        try {
          await this.loadMaterials(container);
        } catch (error) {
          console.error('載入教材選單失敗:', error);
          const menu = container.querySelector('#course-materials');
          if (menu) {
            const status = document.createElement('li');
            status.className = 'dropdown-item text-muted';
            status.textContent = '教材連結暫時無法載入';
            menu.replaceChildren(status);
          }
        }
      }

      // 自動依所在頁面修復導航列的 Logo、圖片與各項連結
      this.fixNavbarLinks(container);

      // 執行載入的 HTML 中的 script 標籤
      const scripts = container.querySelectorAll('script');
      scripts.forEach(script => {
        const newScript = document.createElement('script');
        if (script.src) {
          newScript.src = script.src;
        } else {
          newScript.textContent = script.textContent;
        }
        script.parentNode.removeChild(script);
        document.head.appendChild(newScript);
      });

      // 初始化下拉選單與滾動事件
      this.initializeComponents();

    } catch (error) {
      console.error('載入導航列失敗:', error);
      container.innerHTML = `
        <div class="alert alert-warning" role="alert" style="margin: 10px;">
          <i class="fas fa-exclamation-triangle"></i> 載入導航列失敗，請重新整理頁面
        </div>
      `;
    }
  }

  static async loadMaterials(container) {
    const menu = container.querySelector('#course-materials');
    if (!menu) return;

    const site = await SiteData.load('site');
    const semesters = [...new Set(site.materialCourses.map(id => id.split('-').slice(0, 2).join('-')))];
    const datasets = await Promise.all(semesters.map(semester => SiteData.load('courses/' + semester)));
    const courses = datasets.flatMap(dataset => dataset.courses);

    for (const id of site.materialCourses) {
      const course = courses.find(item => item.id === id);
      if (!course?.materialUrl) continue;
      const li = document.createElement('li');
      li.className = 'dropdown-submenu';
      const link = document.createElement('a');
      link.className = 'dropdown-item';
      link.href = SiteData.assetUrl(course.materialUrl);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.color = 'black';
      link.textContent = id.split('-').slice(0, 2).join('-') + ' ' + course.title;
      li.append(link);
      menu.append(li);
    }
  }

  static fixNavbarLinks(container) {
    const { rootPrefix, isIndex } = this.getPathInfo();

    // 1. 修正 Logo 連結（圖片由資料載入器解析為網站根目錄）
    const logoLink = container.querySelector('.navbar-brand.navbar-logo');
    if (logoLink) {
      logoLink.setAttribute('href', rootPrefix + 'index.html');
    }

    // 2. 修正「歷代網研」連結路徑
    container.querySelectorAll('a[href="history.html"], a[href$="/history.html"]').forEach(a => {
      a.setAttribute('href', rootPrefix + 'history.html');
    });

    // 3. 處理「社團介紹」、「課程資訊」等區塊滾動/跨頁跳轉連結
    const scrollNavLinks = container.querySelectorAll('[data-scroll-nav]');
    scrollNavLinks.forEach(link => {
      const scrollIndex = link.getAttribute('data-scroll-nav');
      if (!isIndex) {
        // 在非首頁（如 history.html, class/class.html, class/class2.html 等）
        // 必須移除 data-scroll-nav，避免本頁引入的 scrollIt.js 攔截點擊 (preventDefault) 導致無法跳轉
        link.removeAttribute('data-scroll-nav');
        // 設定標準跳轉網址，指回首頁對應錨點
        link.setAttribute('href', `${rootPrefix}index.html?data-scroll-index=${scrollIndex}#${scrollIndex}`);
      } else {
        // 在首頁，設置 href 錨點便於直接跳轉或無 JS 降級
        link.setAttribute('href', `#${scrollIndex}`);
      }
    });
  }

  static initializeComponents() {
    // 重新初始化 Bootstrap 下拉選單
    if (typeof bootstrap !== 'undefined') {
      const dropdowns = document.querySelectorAll('.dropdown-toggle');
      dropdowns.forEach(dropdown => {
        new bootstrap.Dropdown(dropdown);
      });
    }

    // 初始化多層下拉選單
    this.initializeSubmenu();

    // 重新綁定滾動時 Logo 替換路徑
    const { rootPrefix } = this.getPathInfo();
    this.initializeScrollEvents(rootPrefix);
  }

  static initializeSubmenu() {
    if (typeof $ === 'undefined') return;

    // 手機版本的多層下拉選單處理
    $('.dropdown-submenu').off('click').on('click', function(e) {
      if ($(window).width() <= 991) {
        e.preventDefault();
        e.stopPropagation();

        const $submenu = $(this).find('.dropdown-menu').first();
        if ($submenu.is(':visible')) {
          $submenu.slideUp(200);
        } else {
          $('.dropdown-submenu .dropdown-menu').slideUp(200);
          $submenu.slideDown(200);
        }
      }
    });

    // 點擊子選單項目時不關閉選單
    $('.dropdown-submenu .dropdown-menu .dropdown-item').off('click').on('click', function(e) {
      e.stopPropagation();
    });
  }

  static initializeScrollEvents(rootPrefix = '') {
    if (typeof $ === 'undefined') return;

    const logoSrc = $('.navbar-logo img').attr('src') || rootPrefix + 'images/ui/logo.jpg';
    $(window).off("scroll.navbar").on("scroll.navbar", function () {
      var bodyScroll = $(window).scrollTop(),
        navbar = $(".navbar");

      if (bodyScroll > 50) {
        $('.navbar-logo img').attr('src', logoSrc);
        navbar.addClass("nav-scroll");
      } else {
        $('.navbar-logo img').attr('src', logoSrc);
        navbar.removeClass("nav-scroll");
      }
    }).trigger('scroll');
  }
}

// 相容大寫小寫調用
const HTMLinclude = HTMLInclude;

// 頁面載入完成後自動加載導航列
document.addEventListener('DOMContentLoaded', function() {
  const { rootPrefix } = HTMLInclude.getPathInfo();
  const navPath = rootPrefix ? (rootPrefix + 'navbar.html') : 'navbar.html';
  HTMLInclude.loadComponent('navbar-container', navPath)
    .catch(error => {
      console.error('Error loading navbar:', error);
    });
});
