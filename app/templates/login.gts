import LoginForm from 'taskflow/components/auth/login-form';
import LanguageSwitcher from 'taskflow/components/layout/language-switcher';
import ThemeSwitcher from 'taskflow/components/layout/theme-switcher';

<template>
  <div
    class="flex min-h-dvh flex-col bg-background text-content transition-theme"
  >
    <header
      class="flex justify-end gap-3 border-b border-border bg-surface p-4"
    >
      <LanguageSwitcher />
      <ThemeSwitcher />
    </header>

    <main class="flex flex-1 items-center justify-center p-4 sm:p-8">
      <LoginForm />
    </main>
  </div>
</template>
