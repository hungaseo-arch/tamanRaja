<script setup lang="ts">
// 모임 로고(왕관 쓴 골프공). 전에는 🏌️ 글자를 썼는데, 이모지는 기기마다 그림이 달라
// 아이폰·안드로이드·윈도우에서 서로 다른 로고로 보였다. 그림 파일 하나로 고정한다.
// 크기는 쓰는 쪽에서 class 로 준다.
import logoUrl from '@/assets/logo.svg';
</script>

<template>
  <!-- 옆에 항상 모임 이름이나 화면 제목이 있어 장식으로 둔다. alt 를 채우면
       화면 낭독기가 모임 이름을 두 번 읽는다. -->
  <img :src="logoUrl" alt="" width="128" height="128" draggable="false" />
</template>
