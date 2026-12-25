<script setup>
import { useData } from 'vitepress';
import DefaultTheme from 'vitepress/theme'

const { Layout } = DefaultTheme

const { frontmatter } = useData()

console.log('Frontmatter:', frontmatter.value)
</script>

<template>
    <Layout>
        <template #doc-before>
            <h1 class="title">{{ frontmatter.title }}</h1>
        </template>
    </Layout>
</template>

<style scoped>
.title {
    font-size: 2rem;
    font-weight: bold;
    margin-bottom: 4rem;
}
</style>
