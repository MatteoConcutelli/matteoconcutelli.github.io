---
layout: page
permalink: /repositories/
title: repositories
description: A selection of my projects on GitHub, mostly from my Cybersecurity master's courses.
nav: true
nav_order: 3
---

{% if site.data.repositories.github_users %}
<p class="repositories-profile">
  {% for user in site.data.repositories.github_users %}
    <i class="fa-brands fa-github"></i>
    Full profile: <a href="https://github.com/{{ user }}" target="_blank" rel="noopener">github.com/{{ user }}</a>
  {% endfor %}
</p>
{% endif %}

{% if site.data.repositories.github_repos %}
<div class="repositories row row-cols-1 row-cols-md-2">
  {% for repo in site.data.repositories.github_repos %}
    {% assign repo_title = repo.title | default: repo.name %}
    <div class="col mb-4">
      <div class="card h-100 hoverable">
        <div class="card-body">
          <h3 class="card-title">
            <a href="https://github.com/{{ repo.name }}" target="_blank" rel="noopener">{{ repo_title }}</a>
          </h3>
          {% if repo.context %}
            <p class="card-context">{{ repo.context }}</p>
          {% endif %}
          <p class="card-text">{{ repo.description }}</p>
          {% if repo.tags %}
            <div class="card-tags">
              {% for tag in repo.tags %}
                <span class="repo-tag">{{ tag }}</span>
              {% endfor %}
            </div>
          {% endif %}
        </div>
        <div class="card-footer">
          <a href="https://github.com/{{ repo.name }}" target="_blank" rel="noopener">
            <i class="fa-brands fa-github"></i> {{ repo.name }}
          </a>
          {% for link in repo.links %}
            <a class="card-link" href="{{ link.url | relative_url }}">
              {% if link.icon %}<i class="{{ link.icon }}"></i>{% endif %} {{ link.label }}
            </a>
          {% endfor %}
        </div>
      </div>
    </div>
  {% endfor %}
</div>
{% endif %}
