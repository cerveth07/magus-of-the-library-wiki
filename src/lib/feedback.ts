import { SITE } from '../config/site.mjs';

function feedbackRepoBase() {
  return (import.meta.env.FEEDBACK_REPO_URL || SITE.repo.url).replace(/\/$/, '');
}

/** 公开联系 / 版权下架联络邮箱（若尚未填写则返回空串）。 */
export function contactEmail() {
  return (import.meta.env.CONTACT_EMAIL || SITE.contactEmail || '').trim();
}

/** Issue Forms uses each field's id as its query parameter. */
export function feedbackUrl(page?: string, url?: URL) {
  const issue = new URL(feedbackRepoBase() + '/issues/new');
  issue.searchParams.set('template', 'correction.yml');
  if (page) {
    issue.searchParams.set('title', `[读者反馈] ${page}`);
    issue.searchParams.set('page', page);
  }
  if (url) issue.searchParams.set('page_url', url.href);
  return issue.href;
}

/** 版权与下架 GitHub Issue 专用联系单链接。 */
export function takedownIssueUrl(page?: string) {
  const issue = new URL(feedbackRepoBase() + '/issues/new');
  issue.searchParams.set('template', 'correction.yml');
  issue.searchParams.set('kind', '版权与下架联系');
  issue.searchParams.set('title', page ? `[版权/下架] ${page}` : '[版权/下架] ');
  if (page) issue.searchParams.set('page', page);
  return issue.href;
}

/** 版权说明或内容下架联系链接：已配置邮箱时走 mailto，否则走 GitHub Issue 专用模板。 */
export function takedownUrl(page?: string) {
  const email = contactEmail();
  if (email) {
    const subject = page ? `版权与内容处理联系：${page}` : '版权与内容处理联系（图书馆的大魔法师中文百科）';
    return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  }
  return takedownIssueUrl(page);
}
