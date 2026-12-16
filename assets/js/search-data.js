// get the ninja-keys element
const ninja = document.querySelector('ninja-keys');

// add the home and posts menu items
ninja.data = [{
    id: "nav-about",
    title: "about",
    section: "Navigation",
    handler: () => {
      window.location.href = "/";
    },
  },{id: "nav-repositories",
          title: "repositories",
          description: "A selection of my projects on GitHub, mostly from my Cybersecurity master&#39;s courses.",
          section: "Navigation",
          handler: () => {
            window.location.href = "/repositories/";
          },
        },{id: "nav-blog",
          title: "blog",
          description: "",
          section: "Navigation",
          handler: () => {
            window.location.href = "/blog/";
          },
        },{id: "nav-cv",
          title: "cv",
          description: "Here&#39;s my curriculum vitae.",
          section: "Navigation",
          handler: () => {
            window.location.href = "/cv/";
          },
        },{id: "post-freerdp-pre-authentication-remote-dos-of-libfreerdp-server-ghsa-h5xg-w9g6-4r2j",
      
        title: "FreeRDP: pre-authentication remote DoS of libfreerdp-server (GHSA-h5xg-w9g6-4r2j)",
      
      description: "One crafted MCS Connect-Initial PDU, sent before any authentication, aborts every server built on libfreerdp-server. Found by fuzzing, fixed in FreeRDP 3.34.0.",
      section: "Posts",
      handler: () => {
        
          window.location.href = "/blog/2026/freerdp-mcs-dos/";
        
      },
    },{id: "post-compatibility-and-efficiency-trade-offs-in-detecting-uum-bugs-a-compiler-assisted-approach",
      
        title: "Compatibility and Efficiency Trade-offs in Detecting UUM Bugs: A Compiler-assisted Approach",
      
      description: "Extended abstract of my master&#39;s thesis in Cybersecurity (Sapienza University of Rome, 2026): CQMSan, a compiler-level opportunistic detector of uses of uninitialised memory for fuzzing. Advisor Prof. Daniele Cono D&#39;Elia, co-advisor Dr. Matteo Marini.",
      section: "Posts",
      handler: () => {
        
          window.location.href = "/blog/2026/cqmsan-thesis/";
        
      },
    },{id: "post-ethical-hacking-linkedin-post",
      
        title: "Ethical Hacking Linkedin Post",
      
      description: "",
      section: "Posts",
      handler: () => {
        
          window.location.href = "/blog/2024/ethical-hacking-linkedin/";
        
      },
    },{id: "news-ethical-hacking-linkedin-post",
          title: 'Ethical-Hacking linkedin post',
          description: "",
          section: "News",handler: () => {
              window.location.href = "/news/announcement_1/";
            },},{id: "news-master-s-thesis-in-cybersecurity-completed-at-sapienza-compatibility-and-efficiency-trade-offs-in-detecting-uum-bugs-a-compiler-assisted-approach-read-the-extended-abstract-or-browse-the-code-of-cqmsan",
          title: 'Master’s thesis in Cybersecurity completed at Sapienza: Compatibility and Efficiency Trade-offs in Detecting...',
          description: "",
          section: "News",},{id: "news-freerdp-published-ghsa-h5xg-w9g6-4r2j-a-pre-authentication-remote-dos-of-libfreerdp-server-i-found-while-fuzzing-fixed-in-3-34-0-write-up",
          title: 'FreeRDP published GHSA-h5xg-w9g6-4r2j, a pre-authentication remote DoS of libfreerdp-server I found while fuzzing....',
          description: "",
          section: "News",},{
        id: 'social-email',
        title: 'email',
        section: 'Socials',
        handler: () => {
          window.open("mailto:%63%6F%6E%63%75%74%65%6C%6C%69%6D%61%74%74%65%6F@%67%6D%61%69%6C.%63%6F%6D", "_blank");
        },
      },{
        id: 'social-github',
        title: 'GitHub',
        section: 'Socials',
        handler: () => {
          window.open("https://github.com/MatteoConcutelli", "_blank");
        },
      },{
        id: 'social-linkedin',
        title: 'LinkedIn',
        section: 'Socials',
        handler: () => {
          window.open("https://www.linkedin.com/in/matteo-concutelli-662289163", "_blank");
        },
      },{
      id: 'light-theme',
      title: 'Change theme to light',
      description: 'Change the theme of the site to Light',
      section: 'Theme',
      handler: () => {
        setThemeSetting("light");
      },
    },
    {
      id: 'dark-theme',
      title: 'Change theme to dark',
      description: 'Change the theme of the site to Dark',
      section: 'Theme',
      handler: () => {
        setThemeSetting("dark");
      },
    },
    {
      id: 'system-theme',
      title: 'Use system default theme',
      description: 'Change the theme of the site to System Default',
      section: 'Theme',
      handler: () => {
        setThemeSetting("system");
      },
    },];
