import Button from 'taskflow/components/ui/button';
import Icon from 'taskflow/components/ui/icon';
import InputPreview from 'taskflow/components/ui/input-preview';
import FormPreview from 'taskflow/components/ui/form-preview';

<template>
  <main class="min-h-screen bg-background p-6 text-content transition-theme">
    <div class="mx-auto max-w-5xl animate-fade-in">

      <header class="mb-8">
        <h1 class="text-page-title font-bold text-brand">
          TaskFlow
        </h1>

        <p class="mt-2 text-muted">
          Design System Preview
        </p>
      </header>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <p class="text-body text-muted">Projects</p>
          <p class="mt-2 text-3xl font-bold">12</p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <p class="text-body text-muted">Tasks</p>
          <p class="mt-2 text-3xl font-bold">48</p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <p class="text-body text-muted">Completed</p>
          <p class="mt-2 text-3xl font-bold text-success">32</p>
        </div>

        <div
          class="rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <p class="text-body text-muted">Overdue</p>
          <p class="mt-2 text-3xl font-bold text-danger">4</p>
        </div>

      </div>

      <section class="mt-6 rounded-card border border-border bg-surface p-6">

        <h2 class="text-heading font-semibold">
          Semantic Colors
        </h2>

        <div class="mt-4 flex flex-wrap gap-3">

          <span class="rounded-button bg-success-soft px-3 py-2 text-success">
            Success
          </span>

          <span class="rounded-button bg-danger-soft px-3 py-2 text-danger">
            Danger
          </span>

          <span class="rounded-button bg-warning-soft px-3 py-2 text-warning">
            Warning
          </span>

          <span class="rounded-button bg-info-soft px-3 py-2 text-info">
            Information
          </span>

        </div>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <Button @variant="primary">
            Primary
          </Button>

          <Button @variant="secondary">
            Secondary
          </Button>

          <Button @variant="danger">
            Delete
          </Button>

          <Button @variant="outline">
            Outline
          </Button>

          <Button @variant="ghost">
            Ghost
          </Button>
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <Button @size="sm">
            Small
          </Button>

          <Button @size="md">
            Medium
          </Button>

          <Button @size="lg">
            Large
          </Button>
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <Button @disabled={{true}}>
            Disabled
          </Button>

          <Button @loading={{true}}>
            Loading
          </Button>

          <Button @variant="primary">
            <Icon @name="plus" @size="sm" />
            Create Project
          </Button>
        </div>

        <div class="mt-6">

          <Button @fullWidth={{true}}>
            Full Width Button
          </Button>
        </div>

      </section>

      <section
        lang="fa-IR"
        dir="rtl"
        class="mt-6 rounded-card border border-border bg-surface p-6 font-fa"
      >
        <h2 class="text-heading font-semibold">
          سیستم مدیریت پروژه
        </h2>

        <p class="mt-2 text-muted">
          بررسی نمایش فونت فارسی و چیدمان راست‌چین
        </p>

        <div class="mt-4 border-s-4 border-brand ps-4">
          این بخش از Logical Properties استفاده می‌کند.
        </div>

      </section>
      <InputPreview />
      <FormPreview />

    </div>
  </main>

  {{outlet}}
</template>
