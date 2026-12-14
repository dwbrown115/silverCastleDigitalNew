import {
  infiniteworldswikicapture,
  moolathonPreview,
} from "./Project Images";
import { Link } from "react-router-dom";
import { projectsBySlug } from "../../Data/projects";
import ProjectOffer from "../../Components/ProjectOffer";
import "./projects.scss";

const projectOrder = [
  "castleaf-info",
  "castlerely-info",
  "aetherforge-info",
  "recall-harbor-info",
  "kernel-info",
  "kjr-info",
  "crowns-and-commons-info",
  "ritual-research-info",
  "last-call-for-beans-info",
  "automatic-task-helper-info",
  "game-server-info",
  "garvivor-info",
];

const currentProjects = projectOrder.map((slug) => projectsBySlug[slug]).filter(Boolean);

const earlierProjects = [
  {
    name: "Moolathon",
    description: "A polished web experience delivered for a client project.",
    image: moolathonPreview,
    url: "https://moolathon.com/",
  },
  {
    name: "Infinite Worlds Wiki",
    description: "A feature-complete fan wiki built for an author and their worlds.",
    image: infiniteworldswikicapture,
    url: "https://master.d1kv85vnf49b6g.amplifyapp.com/",
  },
];

function WorkflowVisual() {
  return (
    <div className="workflow-visual" aria-label="Reusable browser workflow: open, act, check, repeat" role="img">
      <span className="workflow-label">Reusable browser workflow</span>
      <div className="workflow-track">
        {[
          ["01", "Open"],
          ["02", "Act"],
          ["03", "Check"],
          ["04", "Repeat"],
        ].map(([number, label]) => (
          <div className="workflow-node" key={number}><span>{number}</span><strong>{label}</strong></div>
        ))}
      </div>
      <span className="workflow-note">Set it up once. Use it again.</span>
    </div>
  );
}

function renderProjectArt(project, index) {
  if (project.cardIcon) return <div className="project-icon"><img src={project.cardIcon} alt="" loading="lazy" /></div>;
  if (project.image) return <img src={project.image} alt={project.imageAlt || ""} loading="lazy" />;
  if (project.slug === "automatic-task-helper-info") return <WorkflowVisual />;

  return (
    <div className="project-placeholder" aria-label={`${project.name}: ${project.category}`} role="img">
      <span className="project-placeholder-number">Project {String(index + 1).padStart(2, "0")}</span>
      <strong>{project.name}</strong>
      <div className="project-placeholder-footer">
        <span>{project.category}</span>
        <small>{project.status}</small>
      </div>
    </div>
  );
}

/* eslint-disable react/prop-types */
export function ProjectCard({ project, index, stripePreview = false, showDetails = true }) {
  const actions = [project.tryHere, project.secondaryAction].filter(Boolean);
  return (
    <article className={`project-card project-card-${project.name.toLowerCase().replaceAll(/[^a-z]+/g, "-")}`}>
      <div className="project-art">{renderProjectArt(project, index)}</div>
      <div className="project-meta"><span>{project.category}</span><span className="project-status">{project.status}</span></div>
      <h3>{project.name}</h3>
      <p>
        {project.intro}
        {project.disclaimer && <small className="project-disclaimer">{project.disclaimer}</small>}
      </p>
      {actions.length > 0 && (
        <div className="project-links">
          {actions.map((action) => (
            <a key={action.href} className="project-try-link" href={action.href} {...(action.external ? { target: "_blank", rel: "noreferrer" } : {})}>
              {action.label || "Try here"}<span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      )}
      <ProjectOffer content={project} projectName={project.name} preview={stripePreview} />
      {showDetails && <Link className="project-action" to={`/${project.slug}`}>
        View project<span aria-hidden="true">↗</span>
      </Link>}
    </article>
  );
}

function Projects() {
  return (
    <section className="projects" id="projects" aria-labelledby="projects-heading">
      <div className="container">
        <div className="section-heading project-heading">
          <p className="eyebrow">01 / Selected work</p>
          <div>
            <h2 id="projects-heading">Things I’m building.<br /><em>Things I actually use.</em></h2>
            <p>A growing collection of tools, research, and playable games spanning knowledge continuity, adaptive cognition, automation, and backend systems.</p>
          </div>
        </div>

        <div className="current-projects">
          {currentProjects.map((project, index) => <ProjectCard project={project} index={index} key={project.name} />)}
        </div>

        <div className="earlier-work">
          <div className="earlier-heading"><p className="eyebrow">Earlier work</p><p>Previous builds that helped shape the practice.</p></div>
          <div className="earlier-list">
            {earlierProjects.map((project) => (
              <a className="earlier-card" href={project.url} target="_blank" rel="noreferrer" key={project.name}>
                <img src={project.image} alt="" loading="lazy" />
                <span><strong>{project.name}</strong><small>{project.description}</small></span>
                <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Projects;
