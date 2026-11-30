import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useProviders, useToast } from "../app/AppProviders";
import { Badge, Button, SelectField, Skeleton, TextArea, TextInput } from "../components/ui/Primitives";
import { PageTitle } from "../layouts/AppShell";
import type { Contact } from "../types/domain";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters."),
  company: z.string().trim().min(2, "Enter a company name."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().min(7, "Enter a phone number with at least 7 characters."),
  type: z.enum(["Customer", "Supplier", "Both"]),
  status: z.enum(["Active", "Prospect", "On hold"]),
  balance: z.coerce.number().finite("Enter a valid PKR amount."),
  note: z.string().max(500, "Keep the note under 500 characters."),
});

type ContactFormInput = z.input<typeof contactSchema>;
type ContactFormValues = z.output<typeof contactSchema>;
type ContactType = ContactFormInput["type"];
type ContactStatus = ContactFormInput["status"];

function isContactType(value: string): value is ContactType {
  return value === "Customer" || value === "Supplier" || value === "Both";
}

function isContactStatus(value: string): value is ContactStatus {
  return value === "Active" || value === "Prospect" || value === "On hold";
}

const emptyValues: ContactFormInput = {
  name: "",
  company: "",
  email: "",
  phone: "",
  type: "Customer",
  status: "Active",
  balance: 0,
  note: "",
};

function formValues(contact: Contact): ContactFormInput {
  return {
    name: contact.name,
    company: contact.company,
    email: contact.email,
    phone: contact.phone,
    type: contact.type,
    status: contact.status,
    balance: contact.balance,
    note: "",
  };
}

export function ContactFormPage() {
  const { contactId } = useParams();
  const isEditing = Boolean(contactId);
  const providers = useProviders();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: contacts = [], isPending: contactsPending } = useQuery({
    queryKey: ["contacts"],
    queryFn: () => providers.contacts.listContacts(),
    enabled: isEditing,
  });
  const contact = contacts.find((item) => item.id === contactId);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (contact) reset(formValues(contact));
  }, [contact, reset]);

  const mutation = useMutation({
    mutationFn: async (values: ContactFormValues) => {
      const contactValues = {
        name: values.name,
        company: values.company,
        email: values.email,
        phone: values.phone,
        type: values.type,
        status: values.status,
        balance: values.balance,
      };
      if (contactId) return providers.contacts.updateContact(contactId, contactValues);
      return providers.contacts.createContact(contactValues);
    },
    onSuccess: async (savedContact) => {
      await queryClient.invalidateQueries({ queryKey: ["contacts"] });
      showToast(isEditing ? "Contact updated" : "Contact created", `${savedContact.name} is saved in this mock workspace.`);
      navigate("/contacts");
    },
    onError: (error) => {
      setError("root.server", { message: error instanceof Error ? error.message : "The contact could not be saved." });
    },
  });

  async function submit(values: ContactFormValues) {
    await mutation.mutateAsync(values);
  }

  if (isEditing && contactsPending) {
    return <div className="page"><Skeleton className="form-page-skeleton" /><Skeleton className="form-page-skeleton form-page-skeleton--short" /></div>;
  }

  if (isEditing && !contact) {
    return (
      <div className="page">
        <PageTitle title="Contact not found" description="This record is not available in the current demonstration data." />
        <Link className="button button--secondary" to="/contacts">Return to contacts</Link>
      </div>
    );
  }

  return (
    <div className="page">
      <PageTitle
        title={isEditing ? "Edit contact" : "New contact"}
        description={isEditing ? "Update this synthetic contact record." : "Add a synthetic contact to the demonstration workspace."}
        actions={<Badge tone="sage">MOCK DATA</Badge>}
      />
      <nav className="breadcrumbs form-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Workspace</Link><span aria-hidden="true">/</span><Link to="/contacts">Contacts</Link><span aria-hidden="true">/</span><strong>{isEditing ? "Edit contact" : "New contact"}</strong>
      </nav>
      <form className="contact-form" noValidate onSubmit={handleSubmit(submit)}>
        <div className="contact-form__main">
          <section className="form-section">
            <div className="form-section__heading"><h2>Contact details</h2><p>Basic information for this person or organization.</p></div>
            <div className="form-grid">
              <TextInput label="Contact name" required placeholder="e.g. Ayesha Rahman" error={errors.name?.message} {...register("name")} />
              <TextInput label="Company" required placeholder="e.g. Mehran Trading Demo" error={errors.company?.message} {...register("company")} />
              <TextInput label="Email address" required type="email" placeholder="name@company.example" error={errors.email?.message} {...register("email")} />
              <TextInput label="Phone number" required type="tel" placeholder="+92 300 000 0000" error={errors.phone?.message} {...register("phone")} />
              <SelectField
                label="Contact type"
                value={watch("type")}
                onValueChange={(value) => {
                  if (isContactType(value)) setValue("type", value, { shouldDirty: true, shouldValidate: true });
                }}
                options={[
                  { value: "Customer", label: "Customer" },
                  { value: "Supplier", label: "Supplier" },
                  { value: "Both", label: "Customer & supplier" },
                ]}
              />
              <SelectField
                label="Status"
                value={watch("status")}
                onValueChange={(value) => {
                  if (isContactStatus(value)) setValue("status", value, { shouldDirty: true, shouldValidate: true });
                }}
                options={[
                  { value: "Active", label: "Active" },
                  { value: "Prospect", label: "Prospect" },
                  { value: "On hold", label: "On hold" },
                ]}
              />
            </div>
          </section>
          <section className="form-section">
            <div className="form-section__heading"><h2>Account details</h2><p>Amounts are demonstration values in Pakistani rupees.</p></div>
            <div className="form-grid form-grid--single">
              <TextInput label="Opening balance (PKR)" type="number" step="1" inputMode="decimal" error={errors.balance?.message} {...register("balance")} />
              <TextArea label="Internal note" placeholder="Optional note for your team" rows={4} error={errors.note?.message} {...register("note")} />
            </div>
          </section>
          {errors.root?.server && <div className="alert-state" role="alert"><strong>Contact could not be saved</strong><span>{errors.root.server.message}</span></div>}
          <div className="form-actions">
            <Button type="submit" loading={isSubmitting || mutation.isPending}>{isEditing ? "Save changes" : "Create contact"}</Button>
            <Button type="button" variant="secondary" onClick={() => navigate("/contacts")}>Cancel</Button>
          </div>
        </div>
        <aside className="form-aside">
          <span className="sidebar__label">ABOUT THIS FORM</span>
          <p>These controls are powered by a typed mock provider. No live Odoo service or customer database is connected.</p>
          <div className="form-aside__rule" />
          <span className="sidebar__label">REQUIRED FIELDS</span>
          <p>Name, company, email, and phone are validated before the mock record is saved.</p>
        </aside>
      </form>
    </div>
  );
}
