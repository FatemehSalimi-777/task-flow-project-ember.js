export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'import-notation': 'string',

    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: [
          'theme',
          'source',
          'utility',
          'variant',
          'custom-variant',
          'apply',
          'reference',
          'plugin',
          'config',
        ],
      },
    ],
  },
};
