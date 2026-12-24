// @ts-check
// Note: type annotations allow type checking and IDEs autocompletion

const { themes } = require('prism-react-renderer');
const lightCodeTheme = themes.github;
const darkCodeTheme = themes.dracula;

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: '哩度',
  tagline: '',
  url: 'https://hailaz.github.io',
  baseUrl: '/',
  onBrokenLinks: 'throw',
  favicon: 'img/favicon.ico',
  staticDirectories: ['project', 'static'],

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  // organizationName: 'facebook', // Usually your GitHub org/user name.
  // projectName: 'docusaurus', // Usually your repo name.

  // Even if you don't use internalization, you can use this field to set useful
  // metadata like html lang. For example, if your site is Chinese, you may want
  // to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'zh-Hans',
    locales: ['zh-Hans'],
  },
  
  // 百度统计
  scripts: [
    {
      src: 'https://hm.baidu.com/hm.js?e87ca5e773373ad269ebd9ffcc09e213', // Replace with your Baidu Analytics ID
      async: true,
    },
  ],
  themes: ['@docusaurus/theme-live-codeblock', '@docusaurus/theme-mermaid'],
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },
  clientModules: [require.resolve('./src/client/d3-transition.js')],
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: require.resolve('./sidebars.js'),
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            'https://github.com/hailaz/hailaz.github.io/blob/master/',
        },
        blog: {
          blogSidebarTitle: '全部博文',
          blogSidebarCount: 'ALL',
          showReadingTime: true,
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            'https://github.com/hailaz/hailaz.github.io/blob/master/',
        },
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      navbar: {
        title: '哩度',
        logo: {
          alt: 'My Site Logo',
          src: 'img/favicon.ico',
        },
        items: [
          {
            type: 'docSidebar',
            position: 'left',
            sidebarId: 'tech',
            label: '技术',
          },
          {
            type: 'docSidebar',
            position: 'left',
            sidebarId: 'life',
            label: '生活',
          },
          {
            type: 'docSidebar',
            position: 'left',
            sidebarId: 'essay',
            label: '随笔',
          },
          { to: '/blog', label: '博客', position: 'left' },
          {
            to: '/online-tools',
            label: '在线工具',
            position: 'left',
          },
          {
            href: 'pathname:///projects.html',
            label: '项目集',
            position: 'left',
            target: '_self',
          },
          {
            href: 'pathname:///ui-design-guide/configurator/',
            label: '设计工作台',
            position: 'left',
            target: '_self',
          },
          // {
          //   href: 'https://www.hailaz.cn/gflearn/docs/index',
          //   label: 'GFLearn',
          //   position: 'left',
          //   target: '_self',
          // },
         
          {
            href: 'https://github.com/hailaz',
            label: 'GitHub',
            position: 'right',
          },
        ],
      },
      footer: {
        copyright: `${new Date()}`,
      },
      prism: {
        theme: lightCodeTheme,
        darkTheme: darkCodeTheme,
      },
      mermaid: {
        options: {
          flowchart: {
            wrappingWidth: 600,
          },
        },
      },
    }),
  plugins: [
    // 多文档
    // [
    //   '@docusaurus/plugin-content-docs',
    //   {
    //     id: 'learn',
    //     path: 'learn',
    //     routeBasePath: 'learn',
    //     // sidebarPath: require.resolve('./sidebars.js'),
    //     // ……其他选项
    //   },
    // ],
    // 搜索
    [
      require.resolve("@easyops-cn/docusaurus-search-local"),
      {
        hashed: true,
        language: ["zh", "en"],
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
      },
    ],
  ]
};

module.exports = config;
